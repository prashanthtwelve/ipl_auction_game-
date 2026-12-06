import express from "express";
import path from "node:path";

export function registerClientRoutes(app, clientDist) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api(?:\/|$)|health(?:\/|$)|socket\.io(?:\/|$)).*/, (_request, response, next) => {
    response.sendFile(path.join(clientDist, "index.html"), error => error && next(error));
  });
}
