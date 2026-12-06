export function registerHealthRoute(app, io, roomsApi) {
  app.get("/health", (_request, response) => {
    response.json({
      status: "ok",
      rooms: roomsApi.rooms.size,
      connectedClients: io.engine.clientsCount
    });
  });
}
