const $ = (id) => document.getElementById(id)
let socket = null
let currentRoom = null

$("login").addEventListener("submit", (e) => {
  e.preventDefault()
  $("login-error").textContent = ""
  if (socket){
    socket.disconnect()
  }
    
  socket = io(
    { auth: 
      { 
        pseudo: $("pseudo").value 
      } 
    }
  )

  socket.on("connect_error", (err) => {
    $("login-error").textContent = "Connexion refusée : " + err.message
    socket.disconnect()
  })

  socket.on("connect", () => {
    $("login").hidden = true
    $("app").hidden = false
    $("me").textContent = $("pseudo").value.trim()
  })

  socket.on("rooms", (rooms) => {
    $("rooms").innerHTML = ""
    for (const room of rooms) {
      const btn = document.createElement("button")
      btn.textContent = room
      btn.onclick = () => {
        joinRoom(room)
      }
      $("rooms").appendChild(btn)
    }
  })
function joinRoom(room) {
  socket.emit("room:join", room, (res) => {
    if (!res.ok) {
      return alert(res.error)
    }
    
    currentRoom = room
    $("current-room").textContent = room
    $("vote-message").textContent = ""
  })
}
