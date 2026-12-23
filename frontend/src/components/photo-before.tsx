import { Component, createRef, type ComponentProps } from 'react'
import { mayMove } from '@/lib/motion'
import { takePhoto, type Photo } from '@/lib/photo'

type Props = Omit<ComponentProps<'div'>, 'id'> & {
  /** Which page is shown. A new id means that another page comes. */
  id: string
  /** Gets a photo of the old page and its id, when the new page is already there but not yet drawn. */
  onLeave: (photo: Photo, before: string) => void
}

/**
 * Takes a photo of a page in the last moment before React replaces it.
 * Only a class can do that: React calls `getSnapshotBeforeUpdate` right before it changes the page,
 * and gives its result to `componentDidUpdate` right after that.
 */
export class PhotoBefore extends Component<Props> {
  page = createRef<HTMLDivElement>()

  getSnapshotBeforeUpdate({ id }: Props) {
    const page = this.page.current
    return page && id !== this.props.id && mayMove() ? takePhoto(page) : null
  }

  componentDidUpdate({ id }: Props, _state: unknown, photo: Photo | null) {
    if (photo) this.props.onLeave(photo, id)
  }

  render() {
    const { id: _id, onLeave: _onLeave, ...rest } = this.props
    return <div {...rest} ref={this.page} />
  }
}
