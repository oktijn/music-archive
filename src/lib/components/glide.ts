// Both rectangles are viewport-relative. The temporary top-layer face stays out of
// the scroller so a long tracklist cannot clip the flight or change its coordinates.
export function glide(dialog: HTMLDialogElement, target: HTMLElement, preview: DOMRect, leaving: boolean) {
  const end = target.getBoundingClientRect();
  const face = document.createElement('div');
  face.append(target.firstElementChild!.cloneNode(true));
  face.setAttribute('aria-hidden', 'true');
  Object.assign(face.style, {
    position:'fixed', zIndex:'3', pointerEvents:'none', left:end.left+'px', top:end.top+'px',
    width:end.width+'px', height:end.height+'px', transformOrigin:'0 0'
  });
  dialog.append(face);
  target.style.opacity = '0';
  const translate = 'translate(' + (preview.left-end.left) + 'px,' + (preview.top-end.top) + 'px)';
  const scale = 'scale(' + preview.width/end.width + ',' + preview.height/end.height + ')';
  const movement = face.animate([{transform:translate + ' ' + scale}, {transform:'none'}], {
    duration:leaving ? 245 : 340, easing:'cubic-bezier(.22,.62,.27,1)', direction:leaving ? 'reverse' : 'normal'
  });
  function clear() { face.remove(); target.style.opacity = ''; }
  movement.finished.then(clear,clear);
  return movement;
}
