import DrawRegular from 'ol-ext/interaction/DrawRegular.js'

/**
 * DrawRegular that also works by touch. The original takes the small moves of a
 * finger during a tap for a drag and drops the first point, which it does not
 * show either. Here a gesture is a tap until it leaves the click tolerance.
 * Overrides private methods, so check it when updating ol-ext.
 */
export default class DrawRegularExt extends DrawRegular {
  handleEvent_ (evt) {
    switch (evt.type) {
      case 'pointerdown':
        if (evt.activePointers.length > 1) {
          // A second finger zooms or rotates the map
          this.moveMap_()
          return true
        }
        this.pressed_ = true
        this.movesMap_ = false
        this.setsFirstPoint_ = !this.started_
        break
      case 'pointermove':
        // Only a long touch draws while dragging
        if (evt.dragging && !this._longTouch) return true
        break
      case 'pointerdrag':
        if (this.movesMap_) return true
        if (this._longTouch || this.isTap_(evt)) return false
        this.moveMap_()
        return true
      case 'pointerup':
        this.pressed_ = false
        if (evt.originalEvent.type === 'pointercancel') this.moveMap_()
        if (this.movesMap_ || this.setsFirstPoint_) return true
        break
      case 'dblclick':
        // Two quick taps draw, they do not zoom
        return false
    }
    return super.handleEvent_(evt)
  }

  /** Shows the first point until there is a polygon to show */
  start_ (evt) {
    super.start_(evt)
    if (this.setsFirstPoint_) this.drawPoint_(this.center_, true)
  }

  handleMoveEvent_ (evt) {
    // The original calls this with the pointerdown event after a long touch, even if it has ended
    if (evt.type === 'pointerdown' && (!this.pressed_ || this.movesMap_ || this.setsFirstPoint_)) return
    super.handleMoveEvent_(evt)
  }

  isTap_ ({ pixel }) {
    const dx = pixel[0] - this.downPx_[0]
    const dy = pixel[1] - this.downPx_[1]
    return dx * dx + dy * dy <= this.squaredClickTolerance_
  }

  /** The gesture moves the map, so it does not set the first point */
  moveMap_ () {
    this.movesMap_ = true
    if (this.setsFirstPoint_) this.reset()
  }
}
