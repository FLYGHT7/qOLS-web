import { Router } from 'express'
import { readdir, readFile } from 'node:fs/promises'
import { join, extname, basename } from 'node:path'

const router = Router()

const RULES_DIR = join(import.meta.dirname, '..', 'rules')

router.get('/', async (_req, res, next) => {
  try {
    const files = await readdir(RULES_DIR)
    const names = files
      .filter(f => extname(f) === '.json')
      .map(f => basename(f, '.json'))
    res.json({ names })
  } catch (err) {
    next(err)
  }
})

router.get('/:name', async (req, res, next) => {
  const { name } = req.params
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
    res.status(400).json({ error: 'Invalid rule name' })
    return
  }
  try {
    const file = join(RULES_DIR, `${name}.json`)
    const content = await readFile(file, 'utf-8')
    res.json(JSON.parse(content))
  } catch (err) {
    const error = err as NodeJS.ErrnoException
    if (error.code === 'ENOENT') {
      res.status(404).json({ error: `Rule set "${name}" not found` })
      return
    }
    next(err)
  }
})

export default router
