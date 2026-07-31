export interface RobotsGroup {
  agents: string[];
  rules: string[];
}

export function parseRobotsGroups(robots: string): RobotsGroup[] {
  const lines = robots
    .split('\n')
    .map(l => l.replace(/#.*/, '').trim()) // strip comments and trim
    .filter(l => l.length > 0); // remove empty lines

  const groups: RobotsGroup[] = [];
  let currentGroup: RobotsGroup | null = null;
  let collectingAgents = true;

  for (const line of lines) {
    const match = /^user-agent:\s*(.*)$/i.exec(line);
    if (match) {
      // This is a User-agent line
      const agent = match[1].toLowerCase();
      if (collectingAgents && currentGroup) {
        // Add to current group's agents
        currentGroup.agents.push(agent);
      } else {
        // Start a new group
        currentGroup = { agents: [agent], rules: [] };
        groups.push(currentGroup);
        collectingAgents = true;
      }
    } else {
      // This is a rule line (Disallow, Allow, etc.)
      if (!currentGroup) {
        currentGroup = { agents: [], rules: [] };
        groups.push(currentGroup);
      }
      currentGroup.rules.push(line);
      collectingAgents = false;
    }
  }

  return groups;
}
