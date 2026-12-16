import { findTopic } from '#shared/topics'
import { renderTopic } from '../../utils/topicRenderer'

// Treść tematu: markdown z folderu content/ renderowany na serwerze.
// Strony są prerenderowane, więc w produkcji ten endpoint wywołuje się tylko przy buildzie.
export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const topic = findTopic(slug)
  if (!topic) throw createError({ statusCode: 404, statusMessage: 'Nie ma takiego tematu' })

  const markdown = await useStorage('assets:content').getItem<string>(`${slug}.md`)
  if (typeof markdown !== 'string') throw createError({ statusCode: 500, statusMessage: 'Brak treści tematu' })

  return { ...topic, ...(await renderTopic(markdown)) }
})
