// Exercícios de fábrica. Tipo: '' = carga externa, 'c' = peso corporal (+ carga extra), 't' = tempo.
export const GROUPS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteos', 'Panturrilha', 'Abdômen']
const L = [
  ['supino-reto', 'Supino reto', 0], ['supino-inclinado', 'Supino inclinado', 0], ['supino-halteres', 'Supino com halteres', 0], ['supino-maquina', 'Supino na máquina', 0], ['crucifixo', 'Crucifixo', 0], ['crossover', 'Crossover', 0], ['peck-deck', 'Peck deck', 0], ['flexao', 'Flexão de braço', 0, 'c'],
  ['barra-fixa', 'Barra fixa', 1, 'c'], ['puxada-frente', 'Puxada pela frente', 1], ['puxada-triangulo', 'Puxada com triângulo', 1], ['remada-curvada', 'Remada curvada', 1], ['remada-baixa', 'Remada baixa', 1], ['remada-unilateral', 'Remada unilateral', 1], ['remada-cavalinho', 'Remada cavalinho', 1], ['pulldown', 'Pulldown', 1],
  ['desenvolvimento', 'Desenvolvimento com barra', 2], ['desenvolvimento-halteres', 'Desenvolvimento com halteres', 2], ['elevacao-lateral', 'Elevação lateral', 2], ['elevacao-frontal', 'Elevação frontal', 2], ['crucifixo-inverso', 'Crucifixo inverso', 2], ['face-pull', 'Face pull', 2], ['encolhimento', 'Encolhimento', 2],
  ['rosca-direta', 'Rosca direta', 3], ['rosca-alternada', 'Rosca alternada', 3], ['rosca-martelo', 'Rosca martelo', 3], ['rosca-scott', 'Rosca Scott', 3], ['rosca-cabo', 'Rosca no cabo', 3],
  ['triceps-corda', 'Tríceps corda', 4], ['triceps-testa', 'Tríceps testa', 4], ['triceps-frances', 'Tríceps francês', 4], ['triceps-barra', 'Tríceps na barra', 4], ['paralelas', 'Paralelas', 4, 'c'],
  ['agachamento', 'Agachamento livre', 5], ['agachamento-frontal', 'Agachamento frontal', 5], ['hack', 'Agachamento hack', 5], ['leg-press', 'Leg press', 5], ['extensora', 'Cadeira extensora', 5], ['afundo', 'Afundo', 5], ['bulgaro', 'Agachamento búlgaro', 5],
  ['terra', 'Levantamento terra', 6], ['terra-romeno', 'Terra romeno', 6], ['stiff', 'Stiff', 6], ['mesa-flexora', 'Mesa flexora', 6], ['cadeira-flexora', 'Cadeira flexora', 6],
  ['elevacao-pelvica', 'Elevação pélvica', 7], ['abdutora', 'Cadeira abdutora', 7], ['gluteo-cabo', 'Glúteo no cabo', 7],
  ['panturrilha-pe', 'Panturrilha em pé', 8], ['panturrilha-sentado', 'Panturrilha sentado', 8], ['panturrilha-leg', 'Panturrilha no leg press', 8],
  ['abdominal', 'Abdominal', 9, 'c'], ['abdominal-cabo', 'Abdominal no cabo', 9], ['elevacao-pernas', 'Elevação de pernas', 9, 'c'], ['prancha', 'Prancha', 9, 't'],
]
export const LIBRARY = L.map(([id, name, g, k = '']) => ({ id, name, g, k }))

const plan = (name, ...rows) => ({ name, items: rows.map(([ex, sets, reps]) => ({ ex, sets, reps })) })
export const PRESETS = [
  { name: 'A B C', note: 'Empurrar, puxar e pernas. De 3 a 6 dias por semana.', routines: [
    plan('A · Empurrar', ['supino-reto', 4, 8], ['supino-inclinado', 3, 10], ['desenvolvimento-halteres', 3, 10], ['elevacao-lateral', 3, 12], ['triceps-corda', 3, 12]),
    plan('B · Puxar', ['barra-fixa', 3, 8], ['remada-curvada', 4, 8], ['puxada-frente', 3, 10], ['crucifixo-inverso', 3, 12], ['rosca-direta', 3, 10]),
    plan('C · Pernas', ['agachamento', 4, 8], ['leg-press', 3, 10], ['terra-romeno', 3, 10], ['mesa-flexora', 3, 12], ['panturrilha-pe', 4, 12])] },
  { name: 'Superior e inferior', note: 'Dois treinos alternados. 4 dias por semana.', routines: [
    plan('Superior', ['supino-reto', 4, 8], ['remada-curvada', 4, 8], ['desenvolvimento-halteres', 3, 10], ['puxada-frente', 3, 10], ['rosca-direta', 2, 12], ['triceps-corda', 2, 12]),
    plan('Inferior', ['agachamento', 4, 8], ['terra-romeno', 3, 10], ['leg-press', 3, 12], ['mesa-flexora', 3, 12], ['panturrilha-pe', 4, 12], ['prancha', 3, 40])] },
  { name: 'Corpo inteiro', note: 'O mesmo treino, 2 ou 3 dias por semana.', routines: [
    plan('Corpo inteiro', ['agachamento', 3, 8], ['supino-reto', 3, 8], ['remada-baixa', 3, 10], ['terra-romeno', 3, 10], ['desenvolvimento-halteres', 2, 10], ['prancha', 3, 40])] },
]
export const CARDIO = ['Corrida', 'Caminhada', 'Bicicleta', 'Esteira', 'Elíptico', 'Escada', 'Remo', 'Natação', 'Futebol', 'Outro']
export const MEASURES = [['cintura', 'Cintura', 'cm'], ['quadril', 'Quadril', 'cm'], ['peito', 'Peito', 'cm'], ['braco', 'Braço', 'cm'], ['coxa', 'Coxa', 'cm'], ['panturrilha', 'Panturrilha', 'cm'], ['gordura', 'Gordura corporal', '%']]
