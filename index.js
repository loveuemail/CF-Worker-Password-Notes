const html = (todos) => `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Private Notes</title>
    <link href="https://cdn.jsdelivr.net/npm/tailwindcss/dist/tailwind.min.css" rel="stylesheet">
    <style>
      [v-cloak] { display: none; }
      .line-through { text-decoration: line-through; }
    </style>
  </head>
  <body class="bg-gray-100">
    <div id="app" class="w-full h-full flex content-center justify-center mt-8" style="display:none">
      <div class="bg-white shadow-md rounded px-8 pt-6 py-8 mb-4 w-full max-w-md">
        <div class="flex justify-between items-center mb-6">
            <h1 class="text-gray-800 text-xl font-bold">🔐 My private notes</h1>
            <button onclick="logout()" class="text-xs bg-gray-200 hover:bg-red-100 text-gray-600 px-2 py-1 rounded">Logout</button>
        </div>
        <div class="flex mb-4">
          <input class="shadow appearance-none border rounded w-full py-2 px-3 text-gray-800 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-400" 
                 type="text" id="todo-input" placeholder="Content...">
          <button class="bg-blue-500 hover:bg-blue-600 text-white font-bold ml-2 py-2 px-4 rounded transition" id="create">Add</button>
        </div>
        <div id="todos" class="divide-y divide-gray-100"></div>
      </div>
    </div>

    <script>
      const password = sessionStorage.getItem('note_password');

      if (!password) {
          const pw = prompt("Please input your password：\\n(Entering a new password will create a new blank library.)");
          if (pw && pw.trim()) {
              sessionStorage.setItem('note_password', pw.trim());
              location.reload(); 
          }
      } else {
          fetchData();
      }

      window.todos = [];

      async function fetchData() {
          const res = await fetch("/", { 
              headers: { 'x-password': encodeURIComponent(password) } 
          });
          const data = await res.json();
          window.todos = data.todos || [];
          document.getElementById('app').style.display = 'flex';
          populateTodos();
      }

      function logout() {
          sessionStorage.removeItem('note_password');
          location.reload();
      }

      async function updateTodos() {
        await fetch("/", { 
          method: 'PUT', 
          headers: { 
              'x-password': encodeURIComponent(password),
              'Content-Type': 'application/json' 
          },
          body: JSON.stringify({ todos: window.todos }) 
        });
        populateTodos();
      }

      function deleteTodo(id) {
        window.todos = window.todos.filter(t => t.id != id);
        updateTodos();
      }

      function toggleTodo(id) {
        window.todos = window.todos.map(t => {
          if(t.id == id) t.completed = !t.completed;
          return t;
        });
        updateTodos();
      }

      function populateTodos() {
        const container = document.querySelector("#todos");
        container.innerHTML = "";
        
        if (window.todos.length === 0) {
            container.innerHTML = '<p class="text-center text-gray-400 py-4 text-sm">It's empty.</p>';
            return;
        }

        window.todos.forEach(todo => {
          const el = document.createElement("div");
          el.className = "py-4 flex items-center justify-between group";
          el.innerHTML = \`
              <div class="flex items-center flex-1 cursor-pointer" onclick="toggleTodo(\${todo.id})">
                  <input type="checkbox" class="mr-3 h-4 w-4 text-blue-600" \${todo.completed ? 'checked' : ''} onclick="event.stopPropagation(); toggleTodo(\${todo.id})">
                  <span class="\${todo.completed ? 'line-through text-gray-400' : 'text-gray-700'}">\${todo.name}</span>
              </div>
              <button onclick="deleteTodo(\${todo.id})" class="text-gray-300 hover:text-red-500 ml-4 transition opacity-0 group-hover:opacity-100">
                  Delete
              </button>
          \`;
          container.appendChild(el);
        });
      }

      document.querySelector("#create").addEventListener('click', () => {
        const input = document.querySelector("#todo-input");
        if (input.value.trim()) {
          window.todos = [{ id: Date.now(), name: input.value, completed: false }, ...window.todos];
          input.value = "";
          updateTodos();
        }
      });

      document.querySelector("#todo-input").addEventListener('keypress', (e) => {
          if (e.key === 'Enter') document.querySelector("#create").click();
      });
    </script>
  </body>
</html>
`

async function handleRequest(request) {
  const password = request.headers.get('x-password');
  
  const storageKey = "user-note-" + (password || "default");

  if (request.method === 'PUT') {
    if (!password) return new Response("Unauthorized", { status: 401 });
    const body = await request.text();
    await KV_NOTES.put(storageKey, body);
    return new Response(body, { status: 200 });
  }

  if (password && request.headers.get('accept') !== 'text/html') {
    const cache = await KV_NOTES.get(storageKey);
    return new Response(cache || JSON.stringify({ todos: [] }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  return new Response(html("[]"), { 
    headers: { 'Content-Type': 'text/html' } 
  });
}

addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
})
