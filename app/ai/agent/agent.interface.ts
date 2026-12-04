export interface AgentDefinition { name: string; model?: string; instructions?: string; prompt?: string; skills?: string[]; tools?: string[]; maxRounds?: number; delegates?: string[] }
