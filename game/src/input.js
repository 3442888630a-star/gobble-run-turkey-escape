// Keyboard, pointer, and touch input buffering for fixed-timestep simulation.

export function createInput(targetEl, onFirstGesture) {
  const queued = {
    left: false,
    right: false,
    jump: false,
    duck: false,
    start: false,
    restart: false,
    toggleMute: false,
  };

  let touchStartX = null;
  let touchStartY = null;

  function markGesture() {
    if (onFirstGesture) onFirstGesture();
  }

  function handleKeyDown(e) {
    markGesture();
    if (e.repeat) return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        queued.left = true;
        e.preventDefault();
        break;
      case 'ArrowRight':
      case 'KeyD':
        queued.right = true;
        e.preventDefault();
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        queued.jump = true;
        e.preventDefault();
        break;
      case 'ArrowDown':
      case 'KeyS':
        queued.duck = true;
        e.preventDefault();
        break;
      case 'Enter':
        queued.start = true;
        e.preventDefault();
        break;
      case 'KeyR':
        queued.restart = true;
        e.preventDefault();
        break;
      case 'KeyM':
        queued.toggleMute = true;
        e.preventDefault();
        break;
    }
  }

  function handlePointerDown(e) {
    markGesture();
    if (e.pointerType === 'touch') {
      touchStartX = e.clientX;
      touchStartY = e.clientY;
      return;
    }

    const rect = targetEl.getBoundingClientRect();
    if (!rect.width) return;
    const normX = (e.clientX - rect.left) / rect.width;

    queued.start = true;
    queued.restart = true;

    if (normX < 1 / 3) {
      queued.left = true;
    } else if (normX > 2 / 3) {
      queued.right = true;
    } else {
      queued.jump = true;
    }
  }

  function handlePointerUp(e) {
    if (e.pointerType !== 'touch' || touchStartX === null) return;
    const dx = e.clientX - touchStartX;
    const dy = e.clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;

    queued.start = true;
    queued.restart = true;

    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      const rect = targetEl.getBoundingClientRect();
      const normX = rect.width ? (e.clientX - rect.left) / rect.width : 0.5;
      if (normX < 1 / 3) queued.left = true;
      else if (normX > 2 / 3) queued.right = true;
      else queued.jump = true;
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) queued.left = true;
      else queued.right = true;
    } else if (dy < 0) {
      queued.jump = true;
    } else {
      queued.duck = true;
    }
  }

  window.addEventListener('keydown', handleKeyDown);
  targetEl.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointerup', handlePointerUp);

  return {
    consume() {
      const snap = { ...queued };
      queued.left = false;
      queued.right = false;
      queued.jump = false;
      queued.duck = false;
      queued.start = false;
      queued.restart = false;
      queued.toggleMute = false;
      return snap;
    },
    destroy() {
      window.removeEventListener('keydown', handleKeyDown);
      targetEl.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
    },
  };
}
