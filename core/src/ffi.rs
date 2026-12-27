//! Fronteira WebAssembly. Só trafegam `f64` e ponteiros para vetores de `f64`
//! obtidos com `alloc`, então não é preciso gerador de bindings.
//! Contrato: quem chama passa ponteiros de `alloc` com o tamanho informado.

use crate::*;
use std::slice::{from_raw_parts, from_raw_parts_mut};

#[unsafe(no_mangle)]
pub extern "C" fn alloc(len: usize) -> *mut f64 {
    Box::into_raw(vec![0.0f64; len].into_boxed_slice()) as *mut f64
}

/// # Safety
/// `ptr` e `len` precisam ser os mesmos de uma chamada a `alloc`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn dealloc(ptr: *mut f64, len: usize) {
    drop(unsafe { Box::from_raw(std::ptr::slice_from_raw_parts_mut(ptr, len)) });
}

/// # Safety
/// `days`, `values` e `out` com `n` posições.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn w_average(days: *const f64, values: *const f64, n: usize, window: f64, out: *mut f64) {
    let (d, v, o) = unsafe { (from_raw_parts(days, n), from_raw_parts(values, n), from_raw_parts_mut(out, n)) };
    o.copy_from_slice(&moving_average(d, v, window));
}

/// # Safety
/// `days` e `values` com `n` posições.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn w_slope(days: *const f64, values: *const f64, n: usize, window: f64) -> f64 {
    let (d, v) = unsafe { (from_raw_parts(days, n), from_raw_parts(values, n)) };
    slope(d, v, window).unwrap_or(f64::NAN)
}

#[unsafe(no_mangle)]
pub extern "C" fn w_days_to_goal(current: f64, goal: f64, per_day: f64) -> f64 {
    days_to_goal(current, goal, per_day).unwrap_or(f64::NAN)
}

#[unsafe(no_mangle)]
pub extern "C" fn w_one_rep_max(load: f64, reps: f64) -> f64 {
    one_rep_max(load, reps)
}

/// # Safety
/// `sets` com `n * 5` posições; `out` com `n * 5`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn w_history(sets: *const f64, n: usize, exercise: f64, out: *mut f64) -> usize {
    let (s, o) = unsafe { (from_raw_parts(sets as *const Set, n), from_raw_parts_mut(out as *mut DaySummary, n)) };
    let h = exercise_history(s, exercise);
    o[..h.len()].copy_from_slice(&h);
    h.len()
}

/// # Safety
/// `sets` com `n * 5` posições; `out` com `weeks * (2 + groups)`.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn w_weekly(sets: *const f64, n: usize, first_week: f64, weeks: usize, groups: usize, shift: f64, out: *mut f64) {
    let (s, o) = unsafe { (from_raw_parts(sets as *const Set, n), from_raw_parts_mut(out, weeks * (2 + groups))) };
    o.copy_from_slice(&weekly_totals(s, first_week, weeks, groups, shift));
}

/// # Safety
/// `sizes` e `out` com `n` posições.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn w_plates(target: f64, bar: f64, sizes: *const f64, n: usize, out: *mut f64) -> f64 {
    let (s, o) = unsafe { (from_raw_parts(sizes, n), from_raw_parts_mut(out, n)) };
    let (total, counts) = plates(target, bar, s);
    for (slot, c) in o.iter_mut().zip(counts) {
        *slot = f64::from(c);
    }
    total
}
