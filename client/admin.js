const $ = (id) => document.getElementById(id)
let socket = null
let rooms = []
const polls = {}
let stats = {}

$("login").addEventListener("submit", (e) => {
  e.preventDefault()
  $("login-error").textContent = ""
  if (socket) socket.disconnect()
  socket = io("/admin", {
    auth: {
        token: $("token").value 
      } 
    }
  )

  socket.on("connect_error", (err) => {
    $("login-error").textContent = "acces refusé : " + err.message
    socket.disconnect()
  })

  socket.on("connect", () => {
    $("login").hidden = true
    $("app").hidden = false
  })

  socket.on("rooms", (list) => {
    rooms = list
    $("room").innerHTML = ""
    for (const room of rooms) {
      const opt = document.createElement("option")
      opt.value = room
      opt.textContent = room
      $("room").appendChild(opt)
    }
    render()
  })

  socket.on("poll:state", (state) => {
    if (state) polls[state.poll.room] = state
    render()
  })

  socket.on("admin:stats", (s) => {
    stats = s
    render()
  })
})

$("open-form").addEventListener("submit", (e) => {
  e.preventDefault()
  const choices = [...document.querySelectorAll(".choice-input")].map((i) => i.value).filter((v) => v.trim())
  socket.emit("poll:open", { room: $("room").value, question: $("question").value, choices }, (res) => {
    showMessage(res, "le sondage est ouvert")
  })
})

function closePoll(room) {
  socket.emit("poll:close", room, (res) => showMessage(res, "Sondage clos"))
}

function showMessage(res, okText) {
  $("message").textContent = res.ok ? okText : "Refusée : " + res.error
  $("message").className = res.ok ? "ok" : "error"
}

function render() {
  const box = $("rooms")
  box.innerHTML = ""
  for (const room of rooms) {
    const card = document.createElement("div")
    card.className = "card"
    const s = stats[room] || { present: 0, voted: 0 }
    const h = document.createElement("h3")
    h.textContent = `${room} | ${s.present} présents, ${s.voted} votes`
    card.appendChild(h)
    const state = polls[room]
    if (state) {
      const q = document.createElement("p")
      q.textContent = state.poll.question + (state.poll.open ? " (ouvert)" : " (clos)")
      card.appendChild(q)
      for (const choice of state.poll.choices) {
        const line = document.createElement("div")
        line.textContent = `${choice} : ${state.results[choice]}`
        card.appendChild(line)
      }
      if (state.poll.open) {
        const btn = document.createElement("button")
        btn.textContent = "Clore"
        btn.onclick = () => closePoll(room)
        card.appendChild(btn)
      }
    } else {
      card.appendChild(document.createTextNode("Pas de sondages"))
    }
    box.appendChild(card)
  }
}
