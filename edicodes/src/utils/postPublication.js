const presentation = {
  published: ['منتشر شده', 'bg-green-500/10 text-green-500'],
  scheduled: ['زمان‌بندی شده', 'bg-blue-500/10 text-blue-500'],
  draft: ['پیش‌نویس', 'bg-yellow-500/10 text-yellow-500'],
}

export function postPublicationBadge(post) {
  const status = post.effective_status ?? (post.published ? 'published' : post.status)
  const [label, css] = presentation[status] ?? presentation.draft
  return { label, css }
}

export function publicationEditState(post) {
  return {
    status: post.stored_status ?? post.status ?? (post.published ? 'published' : 'draft'),
    published_at: post.published_at,
  }
}

export function publicationPayload(post, initial = null) {
  const payload = {}
  if (!initial || post.status !== initial.status) payload.status = post.status
  if ((!initial && post.status !== 'draft') || (initial && post.published_at !== initial.published_at)) {
    // datetime-local has no offset. Apply the editor's local timezone before sending.
    payload.published_at = post.published_at ? new Date(post.published_at).toISOString() : null
  }
  return payload
}
