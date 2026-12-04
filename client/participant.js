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

  socket.on("room:members", (pseudos) => {
    $("members").innerHTML = ""
    for (const p of pseudos) {
      const li = document.createElement("li")
      li.textContent = p
      $("members").appendChild(li)
    }
  })

  socket.on("poll:state", renderPoll)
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

function renderPoll(state) {
  const box = $("poll")
  box.innerHTML = ""
  if (!state) {
    box.textContent = "Aucun sondage"
    return
  }
  const { poll, results } = state
  const title = document.createElement("h3")
  title.textContent = poll.question + (poll.open ? "" : " (clos : résultats)")
  box.appendChild(title)
  for (const choice of poll.choices) {
    const row = document.createElement("div")
    row.className = "choice"
    if (poll.open) {
      const btn = document.createElement("button")
      btn.textContent = "Voter"
      btn.onclick = () => vote(poll.id, choice)
      row.appendChild(btn)
    }
    const label = document.createElement("span")
    label.textContent = `${choice} : ${results[choice]}`
    row.appendChild(label)
    box.appendChild(row)
  }
}

function vote(pollId, choice) {
  socket.emit("vote", { pollId, choice }, (res) => {
    $("vote-message").textContent = res.ok ? "vote accepté" : "vote refusé : " + res.error
    $("vote-message").className = res.ok ? "ok" : "error"
  })
}
