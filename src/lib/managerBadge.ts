function managerBadge(name: string): string {
  const parenMatch = name.match(/\(([^)]+)\)/)
  if (parenMatch) return parenMatch[1]

  const lastWord = name.trim().split(' ').pop() ?? ''
  if (lastWord.length <= 4 && lastWord === lastWord.toUpperCase()) return lastWord

  return name.slice(0, 2).toUpperCase()
}

export default managerBadge
