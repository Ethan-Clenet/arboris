import { describe, expect, it } from 'vitest'
import { detectStacks } from './mcp-detect-stack'

const known = [
  { id: 'react', label: 'React' },
  { id: 'ts', label: 'TypeScript' },
  { id: 'node', label: 'Node.js' },
  { id: 'prisma', label: 'Prisma' },
  { id: 'postgresql', label: 'PostgreSQL' },
]

const NEXT_PKG = JSON.stringify({
  name: 'app',
  dependencies: {
    next: '16.4.6',
    react: '19.0.0',
    'react-dom': '19.0.0',
  },
  devDependencies: {
    typescript: '5.6.0',
    tailwindcss: '4.0.0',
  },
})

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

  it('détecte next depuis package.json Next 16 (sans Prisma / TanStack)', () => {
    const stacks = detectStacks({ packageJson: NEXT_PKG }, known)
    expect(stacks).toEqual(expect.arrayContaining(['next', 'react', 'ts']))
    expect(stacks).toContain('tailwind')
    expect(stacks).not.toContain('prisma')
    expect(stacks).not.toContain('tanstack')
    expect(stacks).not.toContain('supabase')
  })

  it('résout les alias next / next.js / nextjs même hors stacks catalogue', () => {
    expect(detectStacks({ stack: 'next' }, known)).toContain('next')
    expect(detectStacks({ stack: 'next.js' }, known)).toContain('next')
    expect(detectStacks({ stack: 'nextjs' }, known)).toContain('next')
  })

  it('mappe les scopes @next/* @tanstack/* @vitejs/*', () => {
    const stacks = detectStacks(
      {
        packageJson: JSON.stringify({
          dependencies: {
            '@next/env': '16.4.6',
            '@tanstack/react-router': '1.0.0',
            vite: '7.0.0',
          },
        }),
      },
      known,
    )
    expect(stacks).toEqual(expect.arrayContaining(['next', 'tanstack', 'vite']))
  })
})
