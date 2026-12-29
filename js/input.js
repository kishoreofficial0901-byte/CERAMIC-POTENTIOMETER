/**
 * Handles keyboard and mouse input mapped to logical canvas coordinates.
 */
class InputHandler {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;

    // Keyboard state
    this.keysDown = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    // Mouse state (in logical canvas coordinates)
    this.mouse = {
      x: 0,
      y: 0,
      inside: false,
      buttonsDown: new Set(),
      buttonsPressed: new Set(),
      buttonsReleased: new Set(),
      wheelDelta: 0,
    };

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onMouseEnter = () => { this.mouse.inside = true; };
    this._onMouseLeave = () => { this.mouse.inside = false; };
    this._onWheel = this._handleWheel.bind(this);
    this._onContextMenu = (e) => e.preventDefault();

    this.attach();
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);

    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mouseup", this._onMouseUp);
    this.canvas.addEventListener("mouseenter", this._onMouseEnter);
    this.canvas.addEventListener("mouseleave", this._onMouseLeave);
    this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this._onContextMenu);
  }

  destroy() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    window.removeEventListener("blur", this._onBlur);

    this.canvas.removeEventListener("mousemove", this._onMouseMove);
    this.canvas.removeEventListener("mousedown", this._onMouseDown);
    window.removeEventListener("mouseup", this._onMouseUp);
    this.canvas.removeEventListener("mouseenter", this._onMouseEnter);
    this.canvas.removeEventListener("mouseleave", this._onMouseLeave);
    this.canvas.removeEventListener("wheel", this._onWheel);
    this.canvas.removeEventListener("contextmenu", this._onContextMenu);
  }

  /**
   * Call once at the end of each update frame to clear per-frame edges.
   */
  endFrame() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouse.buttonsPressed.clear();
    this.mouse.buttonsReleased.clear();
    this.mouse.wheelDelta = 0;
  }

  isKeyDown(code) {
    return this.keysDown.has(code);
  }

  isKeyPressed(code) {
    return this.keysPressed.has(code);
  }

  isKeyReleased(code) {
    return this.keysReleased.has(code);
  }

  isMouseDown(button = 0) {
    return this.mouse.buttonsDown.has(button);
  }

  isMousePressed(button = 0) {
    return this.mouse.buttonsPressed.has(button);
  }

  isMouseReleased(button = 0) {
    return this.mouse.buttonsReleased.has(button);
  }

  _updateMousePosition(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const logicalWidth = this.canvas.logicalWidth || this.canvas.width;
    const logicalHeight = this.canvas.logicalHeight || this.canvas.height;

    this.mouse.x = (event.clientX - rect.left) * (logicalWidth / rect.width);
    this.mouse.y = (event.clientY - rect.top) * (logicalHeight / rect.height);
  }

  _handleKeyDown(event) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (!this.keysDown.has(event.code)) {
      this.keysPressed.add(event.code);
    }
    this.keysDown.add(event.code);
  }

  _handleKeyUp(event) {
    this.keysDown.delete(event.code);
    this.keysReleased.add(event.code);
  }

  _handleBlur() {
    this.keysDown.clear();
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouse.buttonsDown.clear();
    this.mouse.buttonsPressed.clear();
    this.mouse.buttonsReleased.clear();
  }

  _handleMouseMove(event) {
    this._updateMousePosition(event);
  }

  _handleMouseDown(event) {
    this._updateMousePosition(event);
    if (!this.mouse.buttonsDown.has(event.button)) {
      this.mouse.buttonsPressed.add(event.button);
    }
    this.mouse.buttonsDown.add(event.button);
  }

  _handleMouseUp(event) {
    this._updateMousePosition(event);
    this.mouse.buttonsDown.delete(event.button);
    this.mouse.buttonsReleased.add(event.button);
  }

  _handleWheel(event) {
    event.preventDefault();
    this.mouse.wheelDelta += event.deltaY;
  }
}
