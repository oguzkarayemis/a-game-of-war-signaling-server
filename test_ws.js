const WebSocket = require('ws');
const ws = new WebSocket('ws://192.168.1.110:9090');

ws.on('open', function open() {
  console.log('connected');
  ws.send(JSON.stringify({type: 'create_room'}));
});

ws.on('message', function incoming(data) {
  console.log('received: %s', data);
  process.exit(0);
});

ws.on('error', function error(err) {
  console.log('error: %s', err);
  process.exit(1);
});
