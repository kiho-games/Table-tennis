// 코어 검증: node tools/test-core.js [index.html]  (물리 · 타구 계산 · 규칙 · 연습 60단계 시범 · 컴퓨터 상대)
const fs = require("fs");
const src = fs.readFileSync(process.argv[2] || require("path").join(__dirname, "..", "index.html"), "utf8");
const m = /<script id="ttcore">([\s\S]*?)<\/script>/.exec(src);
if (!m) throw new Error("ttcore 없음");
new Function(m[1])();
const TT = globalThis.TT;
let fail = 0;
function ok(cond, msg) { if (!cond) { fail++; console.log("  ✗ " + msg); } else console.log("  ✓ " + msg); }

console.log("1. 바운드 높이 (30.5cm 낙하 → 22~24cm)");
{
  const b = TT.mkBall(0.5, 0, 0.305 + TT.R, 0, 0, 0);
  let bounced = false, peak = 0;
  const ev = [];
  for (let i = 0; i < 240 * 2; i++) {
    TT.step(b, ev);
    if (ev.length) { bounced = true; ev.length = 0; }
    if (bounced) peak = Math.max(peak, b.z - TT.R);
  }
  ok(peak > 0.22 && peak < 0.24, "튀어 오른 높이 " + (peak * 100).toFixed(1) + "cm");
}

console.log("2. 회전: 같은 속도 · 각도에서 상회전이 하회전보다 짧게 떨어짐");
{
  const land = function (top) {
    const b = TT.mkBall(0.05, 0, 0.3, 3.5, 0, 0.3, 0, top, 0);
    const ev = [];
    for (let i = 0; i < 960; i++) { TT.step(b, ev, true); const e = ev.find(function (x) { return x.type === "table"; }); if (e) return e.x; ev.length = 0; }
    return 99;
  };
  const lt = land(50 * TT.RPS), lb = land(-50 * TT.RPS), ln = land(0);
  ok(lt < ln && ln < lb, "상회전 " + lt.toFixed(2) + " < 무회전 " + ln.toFixed(2) + " < 하회전 " + lb.toFixed(2));
}

console.log("3. 타구 계산 정확도");
{
  const c = TT.mkBall(-1.6, -0.2, 0.25, -5, 0, 0.5, 0, 0, 0);
  const kinds = ["drive", "smash", "block", "push", "cut"];
  kinds.forEach(function (k) {
    [0.2, 0.8].forEach(function (p) {
      [-0.8, 0, 0.8].forEach(function (aim) {
        const h = TT.makeHit(c, 0, { kind: k, power: p, aim: aim, dtMs: 0, win: 80 });
        const r = TT.shotResult(h.b, 0);
        if (!r.ok) ok(false, k + " p" + p + " aim" + aim + " → " + r.why);
      });
    });
  });
  ok(true, "타구 30가지 모두 상대 코트에 들어감 (실패 시 위에 표시)");
}

console.log("4. 하회전 공을 블록(면 세움)으로 치면 네트 · 커트로 치면 넘어감");
{
  const inc = TT.mkBall(-1.55, 0, 0.18, -5, 0, 0.3, 0, 0, 0);
  // 들어오는 공(-x 진행)의 하회전: top < 0 → wy = top*dx ... spinParts 로 확인
  const top = -55 * TT.RPS; inc.wx = 0; inc.wy = top * -1;   // dx = -1
  const sp = TT.spinParts(inc).top / TT.RPS;
  ok(sp < -50, "들어오는 공 회전 " + sp.toFixed(0) + "회/초 (하회전)");
  const blk = TT.shotResult(TT.makeHit(inc, 0, { kind: "block", power: 0.3, aim: 0 }).b, 0);
  const cut = TT.shotResult(TT.makeHit(inc, 0, { kind: "cut", power: 0.3, aim: 0 }).b, 0);
  ok(!blk.ok, "블록 → " + (blk.ok ? "넘어감" : blk.why));
  ok(cut.ok, "커트 → " + (cut.ok ? "넘어감 칸 " + cut.zone : cut.why));
}

console.log("5. 서브 계산 (내 코트 → 상대 코트, 짧은 서브)");
{
  ["serveTop", "serveBack", "serveSide", "serveNone"].forEach(function (k) {
    [0.1, 0.3, 0.7, 1].forEach(function (p) {
      [-0.8, 0, 0.8].forEach(function (aim) {
        const c = TT.mkBall(-TT.HL - 0.12, -0.3, 0.2, 0, 0, -1);
        const h = TT.makeHit(c, 0, { kind: k, power: p, aim: aim, serve: true, curve: 0.6 });
        const r = TT.serveResult(h.b, 0);
        if (!r.ok) ok(false, k + " p" + p + " aim" + aim + " → " + r.why);
      });
    });
  });
  const sh = TT.serveResult(TT.makeHit(TT.mkBall(-TT.HL - 0.12, 0, 0.2), 0, { kind: "serveBack", power: 0.1, aim: 0, serve: true }).b, 0);
  ok(sh.ok && sh.short, "하회전 짧은 서브가 두 번 튐: " + JSON.stringify(sh));
}

console.log("6. 규칙: 서브 → 리시브 → 투 바운드 / 네트 / 렛");
{
  let r = TT.newRally(0);
  TT.rallyHit(r, 0);
  ok(TT.rallyEvent(r, { type: "table", side: 0 }) === null, "서브 내 코트");
  ok(TT.rallyEvent(r, { type: "table", side: 1 }) === null, "서브 상대 코트");
  ok(TT.rallyHit(r, 1) === null, "리시브");
  ok(TT.rallyEvent(r, { type: "table", side: 0 }) === null, "리시브 들어옴");
  const two = TT.rallyEvent(r, { type: "table", side: 0 });
  ok(two && two.win === 1 && two.why === "투 바운드", "투 바운드 → 상대 득점");
  r = TT.newRally(1); TT.rallyHit(r, 1);
  TT.rallyEvent(r, { type: "table", side: 1 }); TT.rallyEvent(r, { type: "net" });
  const lt = TT.rallyEvent(r, { type: "table", side: 0 });
  ok(lt && lt.let, "렛");
  r = TT.newRally(0); TT.rallyHit(r, 0); TT.rallyEvent(r, { type: "table", side: 0 }); TT.rallyEvent(r, { type: "table", side: 1 });
  TT.rallyHit(r, 1); TT.rallyEvent(r, { type: "net" });
  const nt = TT.rallyEvent(r, { type: "table", side: 1 });
  ok(nt && nt.win === 0 && nt.why === "네트", "리시브가 네트에 걸려 내 코트 → 서버 득점");
  r = TT.newRally(0); TT.rallyHit(r, 0); TT.rallyEvent(r, { type: "table", side: 0 }); TT.rallyEvent(r, { type: "table", side: 1 });
  const fl = TT.rallyEvent(r, { type: "floor" });
  ok(fl && fl.win === 0 && fl.why === "리시브 실패", "리시브 못 함 → 서버 득점");
}

console.log("7. 경기: 서브 교대 · 듀스 · 게임");
{
  const m = TT.newMatch(3, 0);
  const seq = [];
  for (let i = 0; i < 6; i++) { seq.push(m.server); TT.matchPoint(m, i % 2); }
  ok(seq.join("") === "001100", "2점마다 교대 " + seq.join(""));
  m.score = [10, 9]; m.server = TT.serverOf(m); TT.matchPoint(m, 1);
  ok(TT.isDeuce(m), "10:10 듀스");
  const s1 = m.server; TT.matchPoint(m, 0); const s2 = m.server;
  ok(s1 !== s2, "듀스 뒤 1점마다 교대");
  TT.matchPoint(m, 0);
  ok(m.games[0] === 1 && m.score[0] === 0, "12:10 → 게임");
  ok(m.gameFirst === 1, "다음 게임 첫 서브 교대");
}

console.log("8. 칠 자리 예측 · 볼 머신");
{
  const rnd = TT.rng(7);
  ["top", "back", "side", "none", "high"].forEach(function (sp) {
    [1, 2, 3].forEach(function (s) {
      const f = TT.machineBall({ spin: sp, speed: s, pos: "fh" }, 0, rnd, 1);
      const pc = TT.predictContact(f.b, 0);
      if (!pc.ok) ok(false, "머신 " + sp + s + " → " + pc.why);
    });
  });
  ok(true, "볼 머신 공 15가지 모두 칠 수 있음 (실패 시 위에 표시)");
}

console.log("9. 연습 과정 60단계 시범 검증");
{
  let bad = 0;
  TT.STAGES.forEach(function (st) {
    const rnd = TT.rng(11);
    let succ = 0;
    for (let n = 0; n < st.need; n++) {
      if (st.type === "serve") {
        const inp = TT.demoInput(st);
        const c = TT.mkBall(-TT.HL - 0.12, 0, 0.2, 0, 0, -1);
        const h = TT.makeHit(c, 0, inp);
        if (TT.checkStage(st, inp.kind, TT.serveResult(h.b, 0))) succ++;
      } else {
        const f = TT.machineBall(st.feed, n, rnd, 1);
        const pc = TT.predictContact(f.b, 0);
        if (!pc.ok) continue;
        const inp = TT.demoInput(st, pc.state);
        const h = TT.makeHit(pc.state, 0, inp);
        if (TT.checkStage(st, inp.kind, TT.shotResult(h.b, 0))) succ++;
      }
    }
    if (succ < st.need) { bad++; console.log("    ✗ " + st.id + " " + st.t + " → " + succ + "/" + st.need); }
  });
  ok(bad === 0, "60단계 중 실패 " + bad);
}

console.log("10. 컴퓨터 상대: 보통 단계 성공률");
{
  [0, 1, 2].forEach(function (lv) {
    const rnd = TT.rng(3 + lv);
    let good = 0, n = 0;
    for (let i = 0; i < 60; i++) {
      const f = TT.machineBall({ spin: "mix", speed: 2, pos: "rand" }, i, rnd, -1);
      // 머신 공을 상대(side 1) 입장으로 뒤집기
      const b = f.b; b.x = -b.x; b.vx = -b.vx; b.y = -b.y; b.vy = -b.vy; b.wx = -b.wx; b.wy = -b.wy;
      const pc = TT.predictContact(b, 1);
      if (!pc.ok) continue;
      const plan = TT.aiPlan(lv, pc.state, rnd);
      n++;
      if (Math.abs(plan.dtMs) > 80) continue;
      const h = TT.makeHit(pc.state, 1, Object.assign({ win: 80 }, plan));
      if (TT.shotResult(h.b, 1).ok) good++;
    }
    console.log("    " + TT.AI[lv].name + ": " + good + "/" + n);
  });
}
console.log(fail ? "실패 " + fail : "모두 통과");
process.exit(fail ? 1 : 0);
