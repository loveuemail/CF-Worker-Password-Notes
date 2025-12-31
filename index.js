/**
 * ✅ Private Notes (English Version – FULL CODE)
 * - /            -> HTML page
 * - /api/todos   -> JSON API (GET/PUT)
 *
 * Fixes included:
 * 1) Unified default JSON for GET/PUT: {"todos": []} (prevents endless 409 conflicts)
 * 2) Cache-Control: no-store on API responses
 * 3) Password is hashed (SHA-256) before being used as KV key
 * 4) XSS-safe rendering (textContent only)
 * 5) Size limits (item length, total items, body size)
 * 6) Optimistic concurrency control with ETag / If-Match
 *
 * NOTE:
 * - This is NOT end-to-end encrypted.
 * - The server can still read plaintext notes.
 */

/** --------- CONFIG --------- */
const MAX_ITEM_LEN = 5000;
const MAX_ITEMS = 500;
const MAX_BODY_BYTES = 128000;

/** --------- HTML --------- */
const html = () => `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Private Notes</title>
    <link href="https://cdn.jsdelivr.net/npm/tailwindcss/dist/tailwind.min.css" rel="stylesheet">
    <style>
      [v-cloak] { display: none; }
      .line-through { text-decoration: line-through; }
      ::-webkit-scrollbar { width: 4px; }
      ::-webkit-scrollbar-thumb { background: #E5E7EB; border-radius: 10px; }
    </style>
  </head>
  <body class="bg-gray-100">
    <div id="app" class="w-full h-full flex content-center justify-center mt-8" style="display:none">
      <div class="bg-white shadow-md rounded px-8 pt-6 py-8 mb-4 w-full max-w-md">
        <div class="flex justify-between items-center mb-6">
          <h1 class="text-gray-800 text-xl font-bold">🔐 Private Notes</h1>
          <button id="logout-btn" class="text-xs bg-gray-200 hover:bg-red-100 text-gray-600 px-2 py-1 rounded transition">
            Logout
          </button>
        </div>

        <div class="flex mb-2">
          <input
            class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-800 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-400"
            type="text"
            id="todo-input"
            placeholder="Write something..."
            maxlength="${MAX_ITEM_LEN}"
          >
          <button class="bg-blue-500 hover:bg-blue-600 text-white font-bold ml-2 py-2 px-4 rounded transition" id="create">
            Add
          </button>
        </div>

        <div class="text-xs text-gray-400 mb-4">
          <span id="status">Disconnected</span>
        </div>

        <div id="todos" class="divide-y divide-gray-100 max-h-96 overflow-y-auto"></div>
      </div>
    </div>

    <script>
      const API = "/api/todos";
      const MAX_ITEM_LEN = ${MAX_ITEM_LEN};
      const MAX_ITEMS = ${MAX_ITEMS};

      let password = sessionStorage.getItem('note_password');
      let todos = [];
      let version = "0"; // ETag from server

      function setStatus(text) {
        const el = document.getElementById("status");
        if (el) el.textContent = text;
      }

      async function init() {
        if (!password) {
          const pw = prompt(
            "Enter access password:\\n(Entering a new password creates an empty store)"
          );
          if (pw && pw.trim()) {
            sessionStorage.setItem('note_password', pw.trim());
            location.reload();
            return;
          } else {
            setStatus("Not logged in");
            return;
          }
        }

        document.getElementById('logout-btn').addEventListener('click', logout);
        document.getElementById('create').addEventListener('click', onCreate);
        document.getElementById('todo-input').addEventListener('keypress', (e) => {
          if (e.key === 'Enter') document.getElementById('create').click();
        });

        await fetchData();
      }

      function logout() {
        sessionStorage.removeItem('note_password');
        location.reload();
      }

      async function fetchData() {
        try {
          setStatus("Loading...");

          const res = await fetch(API, {
            headers: {
              'x-password': password,
              'accept': 'application/json',
              'cache-control': 'no-store'
            },
            cache: "no-store"
          });

          if (res.status === 401) {
            setStatus("Unauthorized");
            alert("Unauthorized: please check your password");
            logout();
            return;
          }

          if (!res.ok) throw new Error("GET failed: " + res.status);

          version = res.headers.get("etag") || "0";
          const data = await res.json();

          todos = Array.isArray(data.todos) ? data.todos : [];
          document.getElementById('app').style.display = 'flex';
          setStatus("Connected");
          populateTodos();
        } catch (err) {
          console.error(err);
          setStatus("Load failed");
          alert("Failed to load data");
        }
      }

      async function updateTodos() {
        try {
          setStatus("Saving...");

          const res = await fetch(API, {
            method: 'PUT',
            headers: {
              'x-password': password,
              'content-type': 'application/json',
              'accept': 'application/json',
              'if-match': version,
              'cache-control': 'no-store'
            },
            cache: "no-store",
            body: JSON.stringify({ todos })
          });

          if (res.status === 401) {
            setStatus("Unauthorized");
            alert("Unauthorized: please check your password");
            logout();
            return;
          }

          if (res.status === 409) {
            setStatus("Conflict detected, refreshing...");
            await fetchData();
            alert(
              "Concurrent modification detected. Latest data has been loaded. Please retry your action."
            );
            return;
          }

          if (!res.ok) throw new Error("PUT failed: " + res.status);

          version = res.headers.get("etag") || version;
          setStatus("Saved");
          populateTodos();
        } catch (err) {
          console.error(err);
          setStatus("Save failed");
          alert("Failed to save data");
        }
      }

      function onCreate() {
        const input = document.getElementById("todo-input");
        const val = (input.value || "").trim();
        if (!val) return;

        if (val.length > MAX_ITEM_LEN) {
          alert("Text is too long");
          return;
        }
        if (todos.length >= MAX_ITEMS) {
          alert("Item limit reached (" + MAX_ITEMS + ")");
          return;
        }

        const id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
        todos = [{ id, name: val, completed: false }, ...todos];
        input.value = "";
        input.focus();
        updateTodos();
      }

      function deleteTodo(id) {
        if (confirm("Are you sure you want to delete this note?")) {
          todos = todos.filter(t => t.id != id);
          updateTodos();
        }
      }

      function toggleTodo(id) {
        todos = todos.map(t => {
          if (t.id == id) t.completed = !t.completed;
          return t;
        });
        updateTodos();
      }

      async function copyToClipboard(id, btn) {
        const item = todos.find(t => t.id == id);
        if (!item) return;

        try {
          await navigator.clipboard.writeText(item.name);
          const originalText = btn.textContent;
          btn.textContent = "Copied";
          btn.classList.remove('text-blue-400');
          btn.classList.add('text-green-500');

          setTimeout(() => {
            btn.textContent = originalText;
            btn.classList.remove('text-green-500');
            btn.classList.add('text-blue-400');
          }, 1500);
        } catch (err) {
          alert("Copy failed, please copy manually");
        }
      }

      function populateTodos() {
        const container = document.getElementById("todos");
        container.innerHTML = "";

        if (todos.length === 0) {
          const p = document.createElement("p");
          p.className = "text-center text-gray-400 py-4 text-sm";
          p.textContent = "No notes yet";
          container.appendChild(p);
          return;
        }

        for (const todo of todos) {
          const row = document.createElement("div");
          row.className = "py-4 flex items-center justify-between group";

          const left = document.createElement("div");
          left.className = "flex items-center flex-1 cursor-pointer overflow-hidden";
          left.addEventListener("click", () => toggleTodo(todo.id));

          const checkbox = document.createElement("input");
          checkbox.type = "checkbox";
          checkbox.className = "mr-3 h-4 w-4 text-blue-600 flex-shrink-0";
          checkbox.checked = !!todo.completed;
          checkbox.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleTodo(todo.id);
          });

          const text = document.createElement("span");
          text.className =
            "truncate " +
            (todo.completed ? "line-through text-gray-400" : "text-gray-700");
          text.textContent = String(todo.name ?? "");

          left.appendChild(checkbox);
          left.appendChild(text);

          const right = document.createElement("div");
          right.className = "flex items-center ml-2 space-x-3 flex-shrink-0";

          const copyBtn = document.createElement("button");
          copyBtn.className =
            "text-blue-400 hover:text-blue-600 text-xs transition md:opacity-0 group-hover:opacity-100 font-medium";
          copyBtn.textContent = "Copy";
          copyBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            copyToClipboard(todo.id, copyBtn);
          });

          const delBtn = document.createElement("button");
          delBtn.className =
            "text-gray-300 hover:text-red-500 text-xs transition md:opacity-0 group-hover:opacity-100";
          delBtn.textContent = "Delete";
          delBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            deleteTodo(todo.id);
          });

          right.appendChild(copyBtn);
          right.appendChild(delBtn);

          row.appendChild(left);
          row.appendChild(right);
          container.appendChild(row);
        }
      }

      init();
    </script>
  </body>
</html>`;

/** --------- HELPERS --------- */
function textToUint8(str) {
  return new TextEncoder().encode(str);
}

function hexFromBuffer(buf) {
  const bytes = new Uint8Array(buf);
  let hex = "";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0");
  return hex;
}

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest("SHA-256", textToUint8(str));
  return hexFromBuffer(digest);
}

function bad(status, message) {
  return new Response(message, { status });
}

async function readJsonBodyLimited(request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    throw new Error("Body too large");
  }
  const text = await request.text();
  if (textToUint8(text).byteLength > MAX_BODY_BYTES) {
    throw new Error("Body too large");
  }
  return JSON.parse(text);
}

function validateTodosShape(todos) {
  if (!Array.isArray(todos)) return [];
  return todos.slice(0, MAX_ITEMS).map((t) => ({
    id: String(t?.id ?? crypto.randomUUID?.() ?? Date.now()),
    name: String(t?.name ?? "").slice(0, MAX_ITEM_LEN),
    completed: !!t?.completed
  }));
}

async function getStorageKey(password) {
  const hash = await sha256Hex(password);
  return "user-note-" + hash;
}

async function computeEtag(valueText) {
  const h = await sha256Hex(valueText);
  return 'W/"' + h + '"';
}

/** --------- WORKER HANDLER --------- */
async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === "GET" && path === "/") {
    return new Response(html(), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }

  if (path === "/api/todos") {
    const password = request.headers.get("x-password");
    if (!password) return bad(401, "Unauthorized");

    const storageKey = await getStorageKey(password);
    const EMPTY_TEXT = JSON.stringify({ todos: [] });

    if (request.method === "GET") {
      const cache = await env.KRISTIAN_TODOS.get(storageKey);
      const bodyText = cache || EMPTY_TEXT;
      const etag = await computeEtag(bodyText);

      return new Response(bodyText, {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "etag": etag,
          "cache-control": "no-store"
        }
      });
    }

    if (request.method === "PUT") {
      let parsed;
      try {
        parsed = await readJsonBodyLimited(request);
      } catch {
        return bad(413, "Invalid or too large payload");
      }

      const todos = validateTodosShape(parsed.todos);
      const newBodyText = JSON.stringify({ todos });

      const current = await env.KRISTIAN_TODOS.get(storageKey);
      const currentText = current || EMPTY_TEXT;
      const currentEtag = await computeEtag(currentText);

      const ifMatch = request.headers.get("if-match");
      if (ifMatch && ifMatch !== currentEtag) {
        return bad(409, "Conflict");
      }

      await env.KRISTIAN_TODOS.put(storageKey, newBodyText);
      const newEtag = await computeEtag(newBodyText);

      return new Response(newBodyText, {
        status: 200,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "etag": newEtag,
          "cache-control": "no-store"
        }
      });
    }

    return bad(405, "Method Not Allowed");
  }

  return bad(404, "Not Found");
}

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  }
};
