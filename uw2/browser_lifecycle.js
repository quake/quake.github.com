(function (root) {
  'use strict';
  function createLifecycle(windowTarget, documentTarget) {
    return {watch(callback) {
      let blurred = !documentTarget.hasFocus();
      function publish() {
        callback(JSON.stringify({paused: documentTarget.hidden || blurred}));
      }
      function blur() { blurred = true; publish(); }
      function focus() { blurred = false; publish(); }
      function visibility() { blurred = !documentTarget.hasFocus(); publish(); }
      windowTarget.addEventListener('blur', blur);
      windowTarget.addEventListener('focus', focus);
      documentTarget.addEventListener('visibilitychange', visibility);
      publish();
      return {dispose() {
        windowTarget.removeEventListener('blur', blur);
        windowTarget.removeEventListener('focus', focus);
        documentTarget.removeEventListener('visibilitychange', visibility);
      }};
    }};
  }
  // Godot's Web driver can repeatedly request resume() while suspended. A
  // blocked autoplay attempt can remain pending until navigation, accumulating rejected
  // promises. Own one operation per context and start it IN a trusted input
  // handler, not in a later engine frame. Failures remain console errors.
  function createAudioResumeOwner(windowTarget, reportError) {
    const contexts = new Map();
    const released = new WeakSet();
    let retired = false;
    let inGesture = false;
    const inputs = ['pointerdown', 'mousedown', 'mouseup', 'keydown', 'touchend'];
    function start(context, state) {
      if (retired || state.pending || state.failed || context.state !== 'suspended') return;
      state.pending = true;
      let operation;
      try { operation = context.resume(); }
      catch (error) { state.pending = false; state.failed = true; reportError(error); return; }
      Promise.resolve(operation).then(() => {
        state.pending = false;
      }, error => {
        state.pending = false;
        state.failed = true;
        // Firefox rejects an outstanding resume when Godot explicitly closes this context.
        reportError(error, released.has(context) && error?.name === 'InvalidStateError' && error.message === 'Closed before resume completed');
      });
    }
    function gesture(event) {
      if (!event.isTrusted || retired) return;
      inGesture = true;
      queueMicrotask(() => { inGesture = false; });
      for (const [context, state] of contexts) {
        state.failed = false; // A new explicit gesture may retry a failed backend.
        start(context, state);
      }
    }
    function dispose() {
      retired = true;
      for (const name of inputs) windowTarget.removeEventListener(name, gesture, true);
      windowTarget.removeEventListener('pagehide', dispose, true);
      contexts.clear();
    }
    for (const name of inputs) windowTarget.addEventListener(name, gesture, true);
    windowTarget.addEventListener('pagehide', dispose, true);
    return {
      request(context) {
        if (retired || !context || released.has(context) || context.state === 'closed') return;
        if (!contexts.has(context)) contexts.set(context, {pending: false, failed: false});
        if (inGesture) start(context, contexts.get(context));
        // Deliberately do not invoke resume outside trusted input. Already
        // running contexts require no work; engine requests only register intent.
      },
      release(context) { if (context) released.add(context); contexts.delete(context); },
      dispose,
    };
  }
  if (typeof module !== 'undefined') module.exports = {createLifecycle, createAudioResumeOwner};
  if (root) {
    root.uw2Lifecycle = createLifecycle(root, root.document);
    root.uw2AudioResume = createAudioResumeOwner(root, (error, closed) => {
      if (closed) root.console.warn('AudioContext closed with pending resume:', error.name, error.message);
      else root.console.error('AudioContext resume failed', error);
    });
  }
})(typeof window !== 'undefined' ? window : null);
