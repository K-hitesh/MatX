// src/services/multiUserSocket.ts - Production-Ready, Phase 2.2 Final

import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

/**
 * Establishes a WebSocket connection for multi-user collaboration.
 * @param backendUrl The URL of the Socket.IO backend server.
 * @param userId The ID of the current user.
 * @param roomId The ID of the collaboration room to join.
 * @param onSceneUpdate Callback function to handle incoming scene updates from other users.
 */
export function connectMultiUserSocket(
    backendUrl: string,
    userId: string,
    roomId: string,
    onSceneUpdate: (sceneData: any) => void
): void {
    if (socket && socket.connected) {
        console.warn("Socket.IO: Already connected. Disconnecting existing before new connection.");
        disconnectMultiUserSocket(); // Ensure only one connection
    }

    console.log(`Socket.IO: Attempting to connect to ${backendUrl} for room ${roomId} as user ${userId}`);
    
    // Connect with query parameters for user and room identification
    socket = io(backendUrl, {
        query: { userId, roomId },
        transports: ['websocket', 'polling'], // Prioritize websocket
        reconnectionAttempts: 5, // Attempt to reconnect 5 times
        reconnectionDelay: 1000, // 1 second delay between attempts
    });

    socket.on('connect', () => {
        console.log(`Socket.IO: Connected with ID: ${socket?.id}. Joining room ${roomId}.`);
        socket?.emit('joinRoom', { roomId, userId });
    });

    socket.on('sceneUpdate', (data) => {
        console.log("Socket.IO: Received scene update:", data);
        onSceneUpdate(data);
    });

    socket.on('userJoined', (data: { userId: string, totalUsers: number }) => {
        console.log(`Socket.IO: User ${data.userId} joined. Total users: ${data.totalUsers}.`);
        // Optional: show a toast or message in UI
    });

    socket.on('userLeft', (data: { userId: string, totalUsers: number }) => {
        console.log(`Socket.IO: User ${data.userId} left. Total users: ${data.totalUsers}.`);
        // Optional: show a toast or message in UI
    });

    socket.on('disconnect', (reason) => {
        console.log(`Socket.IO: Disconnected: ${reason}.`);
        // Handle reconnection logic in UI if needed
        if (reason === 'io server disconnect') {
            // The server forcefully disconnected us
            console.warn("Socket.IO: Server initiated disconnect.");
            socket?.connect(); // Attempt to reconnect
        }
    });

    socket.on('connect_error', (error) => {
        console.error("Socket.IO: Connection Error:", error);
        // Inform user about connection failure
    });
}

/**
 * Emits a scene update event to other users in the collaboration room.
 * @param sceneData The data representing the scene change (e.g., product position, new product).
 */
export function emitSceneUpdate(sceneData: any): void {
    if (socket && socket.connected) {
        console.log("Socket.IO: Emitting scene update:", sceneData);
        socket.emit('sceneUpdate', sceneData);
    } else {
        console.warn("Socket.IO: Not connected. Cannot emit scene update.");
    }
}

/**
 * Disconnects the Socket.IO connection.
 */
export function disconnectMultiUserSocket(): void {
    if (socket) {
        console.log("Socket.IO: Disconnecting.");
        socket.disconnect();
        socket = null; // Clear reference
    }
}