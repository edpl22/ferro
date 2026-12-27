//! Cálculos do app: tendência de peso, força, volume semanal e anilhas.
//! Tudo aqui é puro e testável; a fronteira com o JavaScript fica em `ffi`.

mod ffi;

/// Uma série executada. A ordem dos campos é o formato usado na fronteira com o JS.
#[derive(Clone, Copy, Debug)]
#[repr(C)]
pub struct Set {
    /// Dias desde 1970-01-01.
    pub day: f64,
    pub exercise: f64,
    pub group: f64,
    /// Carga efetiva em kg (peso corporal já somado quando for o caso).
    pub load: f64,
    pub reps: f64,
}

/// Resumo de um exercício em um dia de treino.
#[derive(Clone, Copy, Debug, PartialEq)]
#[repr(C)]
pub struct DaySummary {
    pub day: f64,
    pub best_1rm: f64,
    pub top_load: f64,
    pub volume: f64,
    pub top_reps: f64,
}

/// Média dos registros nos `window` dias corridos que terminam em cada pesagem.
/// `days` precisa estar em ordem crescente.
pub fn moving_average(days: &[f64], values: &[f64], window: f64) -> Vec<f64> {
    let mut start = 0;
    (0..days.len())
        .map(|i| {
            while days[start] <= days[i] - window {
                start += 1;
            }
            let slice = &values[start..=i];
            slice.iter().sum::<f64>() / slice.len() as f64
        })
        .collect()
}

/// Inclinação (kg/dia) por mínimos quadrados nos últimos `window` dias.
/// Exige 3 pesagens cobrindo ao menos 6 dias; menos que isso é só oscilação de água.
pub fn slope(days: &[f64], values: &[f64], window: f64) -> Option<f64> {
    let last = *days.last()?;
    let from = days.partition_point(|&d| d <= last - window);
    let (x, y) = (&days[from..], &values[from..]);
    if x.len() < 3 || last - x[0] < 6.0 {
        return None;
    }
    let n = x.len() as f64;
    let mx = x.iter().sum::<f64>() / n;
    let my = y.iter().sum::<f64>() / n;
    let sxy: f64 = x.iter().zip(y).map(|(a, b)| (a - mx) * (b - my)).sum();
    let sxx: f64 = x.iter().map(|a| (a - mx).powi(2)).sum();
    (sxx > 0.0).then(|| sxy / sxx)
}

/// Dias até a meta no ritmo atual. `None` se o ritmo afasta da meta ou passa de dois anos.
pub fn days_to_goal(current: f64, goal: f64, per_day: f64) -> Option<f64> {
    let missing = goal - current;
    if missing.abs() < 0.05 {
        return Some(0.0);
    }
    let days = missing / per_day;
    (days.is_finite() && days > 0.0 && days <= 730.0).then(|| days.ceil())
}

/// Repetição máxima estimada (Epley).
pub fn one_rep_max(load: f64, reps: f64) -> f64 {
    if reps < 1.0 || load <= 0.0 {
        0.0
    } else if reps < 2.0 {
        load
    } else {
        load * (1.0 + reps / 30.0)
    }
}

/// Evolução de um exercício, um ponto por dia. `sets` em ordem crescente de dia.
pub fn exercise_history(sets: &[Set], exercise: f64) -> Vec<DaySummary> {
    let mut out: Vec<DaySummary> = Vec::new();
    for s in sets.iter().filter(|s| s.exercise == exercise) {
        if out.last().is_none_or(|d| d.day != s.day) {
            out.push(DaySummary { day: s.day, best_1rm: 0.0, top_load: 0.0, volume: 0.0, top_reps: 0.0 });
        }
        let d = out.last_mut().unwrap();
        d.best_1rm = d.best_1rm.max(one_rep_max(s.load, s.reps));
        d.top_load = d.top_load.max(s.load);
        d.top_reps = d.top_reps.max(s.reps);
        d.volume += s.load * s.reps;
    }
    out
}

/// Semana de um dia. `shift` 0 começa na segunda, 1 no domingo.
/// 1970-01-01 foi uma quinta-feira.
pub fn week_of(day: f64, shift: f64) -> f64 {
    ((day + 3.0 + shift) / 7.0).floor()
}

/// Matriz `weeks` × (2 + groups): séries, tonelagem e séries por grupo muscular.
pub fn weekly_totals(sets: &[Set], first_week: f64, weeks: usize, groups: usize, shift: f64) -> Vec<f64> {
    let cols = 2 + groups;
    let mut out = vec![0.0; weeks * cols];
    for s in sets {
        let w = week_of(s.day, shift) - first_week;
        if w < 0.0 || w >= weeks as f64 {
            continue;
        }
        let row = &mut out[w as usize * cols..][..cols];
        row[0] += 1.0;
        row[1] += s.load * s.reps;
        if s.group >= 0.0 && (s.group as usize) < groups {
            row[2 + s.group as usize] += 1.0;
        }
    }
    out
}

/// Anilhas de cada lado, com o menor número de peças. Se a carga exata não fecha,
/// devolve a maior possível abaixo dela. Retorna o total montado e as quantidades.
pub fn plates(target: f64, bar: f64, sizes: &[f64]) -> (f64, Vec<u32>) {
    const UNIT: f64 = 0.25;
    let mut counts = vec![0; sizes.len()];
    // `f64::min` ignora NaN, então o campo vazio precisa ser barrado antes.
    if target.is_nan() || bar.is_nan() {
        return (bar, counts);
    }
    let side = ((target.min(1000.0) - bar) / 2.0 / UNIT + 1e-6).floor();
    if side < 1.0 {
        return (bar, counts);
    }
    let side = side as usize;
    let units: Vec<usize> = sizes.iter().map(|s| (s / UNIT).round() as usize).collect();
    // best[v] = (peças, última anilha usada) para somar exatamente v
    let mut best: Vec<Option<(u32, usize)>> = vec![None; side + 1];
    best[0] = Some((0, usize::MAX));
    for v in 1..=side {
        for (i, &u) in units.iter().enumerate() {
            if u == 0 || u > v {
                continue;
            }
            if let Some((n, _)) = best[v - u]
                && best[v].is_none_or(|(m, _)| n + 1 < m)
            {
                best[v] = Some((n + 1, i));
            }
        }
    }
    let reached = (0..=side).rev().find(|&v| best[v].is_some()).unwrap_or(0);
    let mut v = reached;
    while v > 0 {
        let (_, i) = best[v].unwrap();
        counts[i] += 1;
        v -= units[i];
    }
    (bar + reached as f64 * UNIT * 2.0, counts)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn set(day: f64, exercise: f64, load: f64, reps: f64) -> Set {
        Set { day, exercise, group: exercise, load, reps }
    }

    #[test]
    fn media_usa_dias_corridos_e_nao_quantidade_de_registros() {
        let avg = moving_average(&[1.0, 2.0, 8.0, 30.0], &[80.0, 82.0, 84.0, 90.0], 7.0);
        assert_eq!(avg, vec![80.0, 81.0, 83.0, 90.0]);
        assert!(moving_average(&[], &[], 7.0).is_empty());
    }

    #[test]
    fn ritmo_de_uma_reta_perfeita() {
        let days: Vec<f64> = (0..28).map(f64::from).collect();
        let kg: Vec<f64> = days.iter().map(|d| 90.0 - 0.1 * d).collect();
        assert!((slope(&days, &kg, 28.0).unwrap() + 0.1).abs() < 1e-9);
    }

    #[test]
    fn ritmo_exige_dados_suficientes() {
        assert_eq!(slope(&[], &[], 28.0), None);
        assert_eq!(slope(&[1.0, 2.0, 3.0], &[80.0, 79.0, 78.0], 28.0), None);
        // pesagem antiga fora da janela não conta
        assert_eq!(slope(&[1.0, 100.0, 101.0], &[80.0, 79.0, 78.0], 28.0), None);
    }

    #[test]
    fn previsao_da_meta() {
        assert_eq!(days_to_goal(85.0, 80.0, -0.1), Some(50.0));
        assert_eq!(days_to_goal(85.0, 80.0, 0.1), None);
        assert_eq!(days_to_goal(85.0, 80.0, 0.0), None);
        assert_eq!(days_to_goal(80.0, 80.0, 0.3), Some(0.0));
        assert_eq!(days_to_goal(200.0, 80.0, -0.01), None);
    }

    #[test]
    fn repeticao_maxima() {
        assert_eq!(one_rep_max(100.0, 1.0), 100.0);
        assert!((one_rep_max(90.0, 10.0) - 120.0).abs() < 1e-9);
        assert_eq!(one_rep_max(100.0, 0.0), 0.0);
        assert_eq!(one_rep_max(0.0, 30.0), 0.0);
    }

    #[test]
    fn historico_agrupa_por_dia() {
        let sets = [set(1.0, 0.0, 60.0, 10.0), set(1.0, 1.0, 20.0, 5.0), set(1.0, 0.0, 70.0, 1.0), set(3.0, 0.0, 65.0, 10.0)];
        let h = exercise_history(&sets, 0.0);
        assert_eq!(h.len(), 2);
        assert_eq!(h[0], DaySummary { day: 1.0, best_1rm: 80.0, top_load: 70.0, volume: 670.0, top_reps: 10.0 });
        assert_eq!(h[1].volume, 650.0);
    }

    #[test]
    fn semana_comeca_na_segunda() {
        // 1970-01-04 domingo, 1970-01-05 segunda
        assert_eq!(week_of(3.0, 0.0), 0.0);
        assert_eq!(week_of(4.0, 0.0), 1.0);
        assert_eq!(week_of(10.0, 0.0), 1.0);
        assert_eq!(week_of(11.0, 0.0), 2.0);
    }

    #[test]
    fn semana_pode_comecar_no_domingo() {
        assert_eq!(week_of(2.0, 1.0), 0.0); // sábado
        assert_eq!(week_of(3.0, 1.0), 1.0); // domingo
        assert_eq!(week_of(9.0, 1.0), 1.0);
        assert_eq!(week_of(10.0, 1.0), 2.0);
    }

    #[test]
    fn totais_semanais() {
        let sets = [set(3.0, 0.0, 10.0, 10.0), set(4.0, 1.0, 10.0, 10.0), set(5.0, 1.0, 5.0, 10.0), set(99.0, 0.0, 1.0, 1.0)];
        let t = weekly_totals(&sets, 0.0, 2, 2, 0.0);
        assert_eq!(t, vec![1.0, 100.0, 1.0, 0.0, 2.0, 150.0, 0.0, 2.0]);
    }

    #[test]
    fn anilhas() {
        let s = [20.0, 15.0, 10.0, 5.0, 2.5, 1.25];
        assert_eq!(plates(100.0, 20.0, &s), (100.0, vec![2, 0, 0, 0, 0, 0]));
        assert_eq!(plates(62.5, 20.0, &s), (62.5, vec![1, 0, 0, 0, 0, 1]));
        // guloso falharia aqui: 30 por lado só com 20 e 15
        assert_eq!(plates(80.0, 20.0, &[20.0, 15.0]), (80.0, vec![0, 2]));
        // não fecha: fica no maior valor abaixo
        assert_eq!(plates(61.0, 20.0, &s).0, 60.0);
        assert_eq!(plates(10.0, 20.0, &s), (20.0, vec![0; 6]));
        assert_eq!(plates(f64::NAN, 20.0, &s).0, 20.0);
        assert_eq!(plates(100.0, 20.0, &[]).0, 20.0);
    }
}
