const WebSocket = require('ws');
const crypto = require('crypto');

const PORT = process.env.PORT || 9090;
const wss = new WebSocket.Server({ port: PORT });

// Store rooms: { roomCode: { host: ws, client: ws } }
const rooms = {};

function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code;
    do {
        code = '';
        for (let i = 0; i < 4; i++) {
            code += chars.charAt(crypto.randomInt(0, chars.length));
        }
    } while (rooms[code]);
    return code;
}

wss.on('connection', (ws) => {
    ws.roomCode = null;
    ws.isHost = false;

    ws.on('message', (messageAsString) => {
        let data;
        try {
            data = JSON.parse(messageAsString);
        } catch (e) {
            return;
        }

        switch (data.type) {
            case 'create_room':
                const code = generateRoomCode();
                rooms[code] = { host: ws, client: null };
                ws.roomCode = code;
                ws.isHost = true;
                ws.send(JSON.stringify({ type: 'room_created', code: code }));
                console.log(`Room created: ${code}`);
                break;

            case 'join_room':
                const roomToJoin = data.code.toUpperCase();
                if (rooms[roomToJoin] && !rooms[roomToJoin].client) {
                    rooms[roomToJoin].client = ws;
                    ws.roomCode = roomToJoin;
                    ws.isHost = false;
                    ws.send(JSON.stringify({ type: 'room_joined', id: 1 })); // Tell client to connect to ID 1
                    rooms[roomToJoin].host.send(JSON.stringify({ type: 'peer_connected', id: 2 })); // Tell host ID 2 joined
                    console.log(`Client joined room: ${roomToJoin}`);
                } else {
                    ws.send(JSON.stringify({ type: 'error', message: 'Room not found or full' }));
                }
                break;

            case 'offer':
            case 'answer':
            case 'candidate':
                if (ws.roomCode && rooms[ws.roomCode]) {
                    const room = rooms[ws.roomCode];
                    const targetWs = ws.isHost ? room.client : room.host;
                    if (targetWs && targetWs.readyState === WebSocket.OPEN) {
                        targetWs.send(JSON.stringify(data));
                    }
                }
                break;
        }
    });

    ws.on('close', () => {
        if (ws.roomCode && rooms[ws.roomCode]) {
            const room = rooms[ws.roomCode];
            const otherWs = ws.isHost ? room.client : room.host;
            if (otherWs && otherWs.readyState === WebSocket.OPEN) {
                otherWs.send(JSON.stringify({ type: 'peer_disconnected' }));
            }
            console.log(`Room closed: ${ws.roomCode}`);
            delete rooms[ws.roomCode];
        }
    });
});

console.log(`Signaling server running on port ${PORT}`);
