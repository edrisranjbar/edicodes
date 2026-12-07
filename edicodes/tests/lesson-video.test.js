import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeLessonVideo } from '../src/utils/lessonVideo.js'

test('canonicalizes pasted YouTube links and embed snippets with start time', () => {
  for (const input of [
    'https://youtu.be/gKfQaUen7tQ?t=1m35s',
    'https://www.youtube.com/watch?v=gKfQaUen7tQ&t=95',
    '<iframe width="640" src="https://www.youtube.com/embed/gKfQaUen7tQ?start=95&amp;autoplay=1"></iframe>',
  ]) assert.equal(normalizeLessonVideo(input), 'https://www.youtube-nocookie.com/embed/gKfQaUen7tQ?start=95')
})

test('accepts Aparat share links and embed URLs', () => {
  const canonical = 'https://www.aparat.com/video/video/embed/videohash/hzhs404/vt/frame'
  assert.equal(normalizeLessonVideo('https://aparat.com/v/hzhs404'), canonical)
  assert.equal(normalizeLessonVideo(canonical), canonical)
})

test('rejects lookalike hosts, unsupported protocols and non-iframe markup', () => {
  for (const input of [
    '', 'http://youtu.be/gKfQaUen7tQ', 'https://youtube.com.example.org/watch?v=gKfQaUen7tQ',
    'https://www.youtube.com:8443/embed/gKfQaUen7tQ', 'https://user@youtu.be/gKfQaUen7tQ',
    '<iframe data-src="https://youtu.be/gKfQaUen7tQ"></iframe>', 'https://aparat.com/v/APARAT_HASH',
    '<img src="https://www.youtube.com/embed/gKfQaUen7tQ">',
  ]) assert.equal(normalizeLessonVideo(input), null, input)
})
