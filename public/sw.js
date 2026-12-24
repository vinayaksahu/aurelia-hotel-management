self.addEventListener("push", (e) =>
  e.waitUntil(
    self.registration.showNotification("Aurelia · New task", {
      body: "Open your staff queue for the latest request.",
      tag: "hotel",
    }),
  ),
);
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow("/"));
});
