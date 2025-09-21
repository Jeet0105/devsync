export const socketHandler = (io) => {
    io.on('connection', (socket) => {
        console.log('🟢 New client connected:', socket.id)
        socket.on('disconnect', () => {
            console.log('🔴 Client disconnected:', socket.id);
        }
        );

        // Additional event handlers can be added here
        socket.on('joinWorkspace', (workspaceId) => {
            socket.join(workspaceId);
            console.log(`Socket ${socket.id} joined workspace ${workspaceId}`);
        });

        socket.on('leaveWorkspace', (workspaceId) => {
            socket.leave(workspaceId);
            console.log(`Socket ${socket.id} left workspace ${workspaceId}`);
        });

        
    });
};