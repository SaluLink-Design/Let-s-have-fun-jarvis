import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import OpenAI from 'openai'

const PORT = process.env.PORT || 8787
const OPENAI_API_KEY = process.env.OPENAI_API_KEY

const app = express()
app.use(cors())
app.use(express.json({ limit: '1mb' }))

const client = OPENAI_API_KEY ? new OpenAI({ apiKey: OPENAI_API_KEY }) : null

const defaultPlan = {
  shape: 'box',
  size: 1,
  color: '#60a5fa',
  detail: 0.4,
  description:
    'A compact cubic module with subtle beveled edges, designed for quick iteration.',
  simulationSteps: [
    'Analyze prompt intent and extract dominant geometry.',
    'Select a primitive shape that best matches the concept.',
    'Apply sizing and color to match tone and scale.',
    'Ready for user refinement and export.',
  ],
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true })
})

app.post('/api/plan', async (req, res) => {
  const { prompt, mode } = req.body ?? {}

  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required.' })
  }

  if (!client) {
    return res.json({
      ...defaultPlan,
      description: `${defaultPlan.description} (Set OPENAI_API_KEY for custom planning.)`,
    })
  }

  try {
    const system = `You are a 3D planning assistant. Return strict JSON only.
JSON schema:
{
  "shape": "box|sphere|cylinder|cone|torus",
  "size": number (0.2 to 5),
  "color": hex string,
  "detail": number (0 to 1),
  "description": string,
  "simulationSteps": string[]
}
Keep simulationSteps 3-6 items.`

    const response = await client.responses.create({
      model: 'gpt-4o-mini',
      input: [
        { role: 'system', content: system },
        {
          role: 'user',
          content: `Mode: ${mode || 'concept'}. Prompt: ${prompt}`,
        },
      ],
      max_output_tokens: 300,
    })

    const text = response.output_text?.trim()
    if (!text) {
      return res.json(defaultPlan)
    }

    const plan = JSON.parse(text)
    return res.json(plan)
  } catch (error) {
    return res.json({
      ...defaultPlan,
      description: `${defaultPlan.description} (Planner fallback: ${error.message})`,
    })
  }
})

app.listen(PORT, () => {
  console.log(`Jarvis planner server running on http://localhost:${PORT}`)
})
