import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

window.Pusher = Pusher

function makeEcho() {
  return new Echo({
    broadcaster: 'reverb',
    key: 'quizpulse-key',
    wsHost: 'localhost',
    wsPort: 8080,
    wssPort: 8080,
    forceTLS: false,
    enabledTransports: ['ws', 'wss'],
    authEndpoint: 'http://localhost:8000/broadcasting/auth',
    auth: {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('qp_token') || ''}`,
      },
    },
  })
}

let _echo = null

export function getEcho() {
  if (!_echo) _echo = makeEcho()
  return _echo
}

// Call after login so the auth header picks up the fresh token
export function resetEcho() {
  if (_echo) {
    _echo.disconnect()
    _echo = null
  }
}
