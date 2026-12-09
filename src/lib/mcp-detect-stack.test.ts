import { describe, expect, it } from 'vitest'
import { detectStacks } from './mcp-detect-stack'

const known = [
  { id: 'react', label: 'React' },
  { id: 'ts', label: 'TypeScript' },
  { id: 'node', label: 'Node.js' },
  { id: 'prisma', label: 'Prisma' },
  { id: 'postgresql', label: 'PostgreSQL' },
]

describe('detectStacks', () => {
  it('résout les alias CLI (node.js, k8s, postgres)', () => {
    expect(detectStacks({ stack: 'node.js' }, known)).toEqual(['node'])
    expect(detectStacks({ stack: 'TypeScript' }, known)).toEqual(['ts'])
    expect(detectStacks({ stack: 'postgres' }, known)).toEqual(['postgresql'])
  })

  it('mappe les dépendances d’un package.json', () => {
    const stacks = detectStacks(
      {
        packageJson: `{
          "dependencies": {
            "react": "19",
            "@prisma/client": "7.10.1",
            "pg": "8"
          },
          "devDependencies": { "typescript": "5" }
        }`,
      },
      known,
    )
    expect(stacks).toEqual(expect.arrayContaining(['react', 'prisma', 'postgresql', 'ts']))
  })

  it('ignore un JSON invalide et retombe sur la stack texte', () => {
    expect(detectStacks({ stack: 'react', packageJson: '{not json' }, known)).toEqual(['react'])
  })
})
