window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Canvas element #game-canvas not found.");
  }

  const game = new Game(canvas, {
    width: 960,
    height: 540,
  });

  game.init();
  game.start();
});
