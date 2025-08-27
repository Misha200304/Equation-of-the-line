// Frontend logic for Point-Line Membership Checker
(function(){
  const eqEl = document.getElementById('equation');
  const ptsEl = document.getElementById('points');
  const stepsEl = document.getElementById('steps');
  const finalEl = document.getElementById('final');
  const expander = document.getElementById('expander');
  const solution = document.getElementById('solution');
  const generateBtn = document.getElementById('generate');

  // cache for plot config per generated problem
  let cachedPlotConfig = null;
  // store current rendered problem so visualizer can access the point
  let currentProblem = null;

  function formatEquation(m,b){
    const bPart = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
    return `y = ${m}x ${bPart}`;
  }

  function parseLine(eq){
    const s = eq.replace(/\s+/g,'');
    const m = s.match(/^y=([+-]?\d*)x([+-]?\d+)?$/i);
    if(m){
      const mVal = m[1]===''?1:parseInt(m[1],10);
      const bVal = m[2]?parseInt(m[2],10):0;
      return {m:mVal,b:bVal};
    }
    return {m:NaN,b:NaN};
  }

  function checkPoint(p,line){
    const yExp = line.m * p.x + line.b;
    return {p, yExp, onLine: yExp === p.y};
  }

  function renderSolution(line, points, results){
    stepsEl.innerHTML = '';
    results.forEach((r) => {
      const p = r.p;
      const container = document.createElement('div');
      container.className = 'math plain-steps';

      const eqLine = document.createElement('div'); eqLine.className = 'eq';
      eqLine.textContent = `Equation: y = ${line.m}x ${line.b >= 0 ? `+ ${line.b}` : `- ${Math.abs(line.b)}`}`;

      const subLine = document.createElement('div'); subLine.textContent = `1) Substitute x = ${p.x}`;
      const calcLine = document.createElement('div'); calcLine.textContent = `   y = ${line.m} * ${p.x} + ${line.b} = ${r.yExp}`;
      const pointLine = document.createElement('div'); pointLine.textContent = `2) Point (${p.x}, ${p.y}) has y = ${p.y}`;
      const resultLine = document.createElement('div'); resultLine.className = 'result';
      resultLine.textContent = r.onLine ? `Result: ${r.yExp} = ${p.y} → the point lies on the line.` : `Result: ${r.yExp} ≠ ${p.y} → the point does NOT lie on the line.`;

      container.appendChild(eqLine);
      container.appendChild(subLine);
      container.appendChild(calcLine);
      container.appendChild(pointLine);
      container.appendChild(resultLine);
      stepsEl.appendChild(container);
    });
    finalEl.textContent = results[0].onLine ? 'Final: The point lies on the line.' : 'Final: The point does not lie on the line.';
  }

  // Instead of drawing a SVG, show only the slope value in the UI per user's latest request.
  function updateSlopeDisplay(line){
    const disp = document.getElementById('slope-display');
    if(!disp) return;
    disp.textContent = '';
  // header text (no numeric value shown)
  const txt = document.createElement('div'); txt.textContent = `Slope`;
    disp.appendChild(txt);
  // small visualizer (also draw the single point if available)
  const existingSvg = disp.querySelector('svg'); if(existingSvg) existingSvg.remove();
  const pt = currentProblem && currentProblem.pts && currentProblem.pts[0] ? currentProblem.pts[0] : null;
  const onLine = currentProblem && currentProblem.results && currentProblem.results[0] ? currentProblem.results[0].onLine : false;
  const viz = renderSlopeViz(line, pt, onLine);
    if(viz) disp.appendChild(viz);
    disp.classList.remove('hidden');
  }

  // Render a compact SVG showing the line and its x/y intercepts.
  function renderSlopeViz(line, point, onLine){
  // choose a symmetric viewBox so axes cross at (0,0)
  const span = 12; // +/- span in user units
  const xMin = -span, xMax = span, yMin = -span, yMax = span;
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(SVG_NS,'svg');
    svg.setAttribute('viewBox', `${xMin} ${yMin} ${xMax - xMin} ${yMax - yMin}`);
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');

    // axes
  // helper to convert math y (up-positive) to SVG y (down-positive): invert
  const yCoord = (v) => -v;
  const xAxis = document.createElementNS(SVG_NS,'line');
  xAxis.setAttribute('class','viz-axes'); xAxis.setAttribute('x1',xMin); xAxis.setAttribute('y1',yCoord(0)); xAxis.setAttribute('x2',xMax); xAxis.setAttribute('y2',yCoord(0));
  const yAxis = document.createElementNS(SVG_NS,'line');
  yAxis.setAttribute('class','viz-axes'); yAxis.setAttribute('x1',0); yAxis.setAttribute('y1',yCoord(yMin)); yAxis.setAttribute('x2',0); yAxis.setAttribute('y2',yCoord(yMax));
    svg.appendChild(xAxis); svg.appendChild(yAxis);

    // compute intersections of line y = m x + b with axes
    const b = line.b; const m = line.m;
    // y-intercept at (0, b)
    const yInt = {x:0, y:b};
    // x-intercept where y=0 => x = -b/m (if m != 0)
    const xInt = (Math.abs(m) > 1e-9) ? {x: -b / m, y:0} : null;

    // clamp to viewBox for drawing extended line segment
    const pts = [];
    // evaluate line at xMin and xMax
  pts.push([xMin, m * xMin + b]); pts.push([xMax, m * xMax + b]);
  // draw line (between those two points) — invert y so positive m goes up
  const lineEl = document.createElementNS(SVG_NS,'line');
  lineEl.setAttribute('class','viz-line');
  lineEl.setAttribute('x1',String(pts[0][0])); lineEl.setAttribute('y1',String(yCoord(pts[0][1])));
  lineEl.setAttribute('x2',String(pts[1][0])); lineEl.setAttribute('y2',String(yCoord(pts[1][1])));
  svg.appendChild(lineEl);

    // draw y-intercept dot (green)
    const yDot = document.createElementNS(SVG_NS,'circle');
  yDot.setAttribute('class','viz-dot yint'); yDot.setAttribute('cx',String(yInt.x)); yDot.setAttribute('cy',String(yCoord(yInt.y))); yDot.setAttribute('r','0.35');
    svg.appendChild(yDot);
  // no numeric labels for intercepts (visual only)

    // draw x-intercept dot (red) if exists and finite
    if(xInt && isFinite(xInt.x) && Math.abs(xInt.x) < 1e6){
      const xDot = document.createElementNS(SVG_NS,'circle');
      xDot.setAttribute('class','viz-dot'); xDot.setAttribute('cx',String(xInt.x)); xDot.setAttribute('cy',String(yCoord(0))); xDot.setAttribute('r','0.35');
      svg.appendChild(xDot);
    }

    // draw the user point if provided: green when on line, red when off
    if(point){
      const ptEl = document.createElementNS(SVG_NS,'circle');
      ptEl.setAttribute('class','viz-point'); ptEl.setAttribute('cx',String(point.x)); ptEl.setAttribute('cy',String(yCoord(point.y)));
      ptEl.setAttribute('r','0.45');
      ptEl.setAttribute('fill', onLine ? '#16a34a' : '#ef4444');
      ptEl.setAttribute('stroke','#fff'); ptEl.setAttribute('stroke-width','0.1');
      svg.appendChild(ptEl);
    }

    return svg;
  }

  function computeAndRender(equationStr, pts){
    const line = parseLine(equationStr);
    const results = pts.map(p => checkPoint(p,line));
    eqEl.textContent = equationStr;
    ptsEl.textContent = pts.map(p=>`(${p.x}, ${p.y})`).join(', ');
    renderSolution(line, pts, results);
  // save current state for visualizer
  currentProblem = { line, pts, results };
  // Do NOT render the plot automatically here. Plotting happens only when user
  // clicks the "Show Line" button (per new behavior request).
  }

  function randInt(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
  function generateProblem(){
    // new problem → clear cached plot config so spans recompute
    cachedPlotConfig = null;
    let slope = 0; while(slope === 0) slope = randInt(-4,4);
    const b = randInt(-10,10);
    const x = randInt(-6,6);
    const onLine = Math.random() < 0.5;
    const y = onLine ? slope * x + b : slope * x + b + (Math.random()<0.5?-randInt(1,4):randInt(1,4));
    const eq = formatEquation(slope,b);
    computeAndRender(eq, [{x,y}]);
  }

  // initial
  computeAndRender('y = 2x + 5', [{x:2,y:9}]);

  expander.addEventListener('click', ()=>{
    const expanded = expander.getAttribute('aria-expanded') === 'true';
    expander.setAttribute('aria-expanded', String(!expanded));
    if(expanded){
      // collapsing: hide solution and slope display
      solution.classList.add('hidden'); solution.setAttribute('aria-hidden','true');
      const slope = document.getElementById('slope-display'); if(slope) slope.classList.add('hidden');
    } else {
      // expanding: show textual solution only; ensure plot-area stays hidden until Show Line
      solution.classList.remove('hidden'); solution.setAttribute('aria-hidden','false');
      // ensure MathJax typesetting runs for solution text
      if(window.MathJax && window.MathJax.typesetPromise){ window.MathJax.typesetPromise([solution]).catch(()=>{}).then(()=>{
        const line = parseLine(eqEl.textContent);
        updateSlopeDisplay(line);
      }); } else { const line = parseLine(eqEl.textContent); updateSlopeDisplay(line); }
    }
  });

  generateBtn.addEventListener('click', ()=> generateProblem());

  // No Show Line button anymore — slope is displayed when solution is revealed.

})();

