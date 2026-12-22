

// initing and object on page load for new AHP
let AHP = {
    goal: '',
    crit: ['Criterion 1', 'Criterion 2', 'Criterion 3'],
    alt: ['Option 1', 'Option 2'],
    critMatrix: [],
    altMatrix: [],
};

// the scales which criteria will be compared according
const SCALE = [7, 6, 5, 4, 3, 2, 1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7];


// just for ui make the ratio as 1/2
function ratioConverter(v) {
    return v >= 1 ? String(Math.round(v)) : '1/' + Math.round(1 / v);
}


// when calculating consistent ratio it should be  -0.1 <= c <= +0.1 
const randomIndexes = [0, 0, 0.58, 0.9, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49];

function initMatrix(n) {
    // 2D array filled with 1s 
    const matrix = [];

    for (let i = 0; i < n; i++) {
        const row = [];

        for (let j = 0; j < n; j++) {
            row.push(1);
        }

        matrix.push(row);
    }

    return matrix;
}



function resize(m, n) {
    const r = initMatrix(n);
    if (m) for (let i = 0; i < Math.min(n, m.length); i++) {
        for (let j = 0; j < Math.min(n, m.length); j++) {
            r[i][j] = m[i][j];
        }
    }
    return r
}

function sync() {
    AHP.critMatrix = resize(AHP.critMatrix, AHP.crit.length);
    AHP.altMatrix = AHP.crit.map((_, c) => resize(AHP.altMatrix[c], AHP.alt.length));
}

function fill(n, up) {
    const m = initMatrix(n);
    let k = 0;
    for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
            m[i][j] = up[k]; m[j][i] = 1 / up[k];
            k++
        }
    }
    return m
}


// calc the weights for criteria which is 
function weights(m) {
    const n = m.length;
    // the root (to n which is the number of rows/cols) of the product (*) of each criteria for the provided matrix 
    const rootOfProd = [];

    for (let i = 0; i < n; i++) {
        let product = 1;

        for (let j = 0; j < n; j++) {
            product *= m[i][j];
        }

        rootOfProd.push(Math.pow(product, 1 / n));
    }

    // het the sum to all rows
    const s = rootOfProd.reduce((a, b) => a + b, 0);
    // number or row / the prev sum (normalizing) so the sum of all of them will be 1
    return rootOfProd.map(v => v / s);
}



// Consistency ratio
function constRatio(m, w) {
    const n = m.length; if (n < 3) return 0;
    const lam = m.reduce((a, r, i) => a + r.reduce((p, v, j) => p + v * w[j], 0) / w[i], 0) / n;
    return ((lam - n) / (n - 1)) / randomIndexes[n - 1];
}


// show is its const ration or not
function constRatioErr(m, w) {
    if (m.length < 3) return '';
    const c = constRatio(m, w);
    const [cls, msg] = c <= 0.1
        ? ['good', 'consistent.']
        : ['bad', 'above 0.10, so recheck your judgments.'];

    return `<p class="${cls} mute">Consistency ratio ${c.toFixed(3)}: ${msg}</p>`;
}



function matrixHTML(m, names, key) {
    const n = names.length;
    let h = '<div class="scroll"><table><tr><th></th>' + names.map(x => `<th>${x}</th>`).join('') + '</tr>';

    for (let i = 0; i < n; i++) {
        h += `<tr><th>${names[i]}</th>`;

        for (let j = 0; j < n; j++) {
            if (i === j) h += '<td class="d">1</td>';

            else if (j < i) h += `<td class="d">${ratioConverter(m[i][j])}</td>`;

            else {
                let idx = 0, best = Infinity;
                SCALE.forEach((v, k) => {
                    const d = Math.abs(
                        Math.log(v / m[i][j]));
                    if (d < best) {
                        best = d; idx = k
                    }
                });
                h += `<td><select aria-label="${names[i]} compared with ${names[j]}" data-k="${key}" data-i="${i}" data-j="${j}">` + SCALE.map((v, k) => `<option value="${k}"${k === idx ? ' selected' : ''}>${ratioConverter(v)}</option>`).join('') + '</select></td>';
            }
        }
        h += '</tr>';
    }
    return h + '</table></div>';
}


function barRows(names, w) {
    const mx = Math.max(...w);
    return names.map((n, i) => `<div class="w${w[i] === mx ? ' top' : ''}"><span>${n}</span><div class="bar"><i style="width:${(w[i] * 100).toFixed(1)}%"></i></div><span class="num">${w[i].toFixed(3)}</span></div>`).join('');
}
function listEditor(title, arr, id) {
    return `<h3>${title}</h3>` + arr.map((v, i) => `<div class="row"><input type="text" value="${v}" data-list="${id}" data-i="${i}" aria-label="${title} ${i + 1}"><button class="remove-btn" data-rm="${id}" data-i="${i}" aria-label="Remove ${v}">Remove</button></div>`).join('') +
        `<button data-add="${id}" class="add-btn">Add ${id === 'crit' ? 'criterion' : 'alternative'}</button>`;
}
function renderSetup() {
    document.getElementById('setup').innerHTML =
        `<label for="goal" class="mute">Goal</label><input type="text" id="goal" value="${AHP.goal}" placeholder="What are you deciding?">` +
        listEditor('Criteria', AHP.crit, 'crit') + listEditor('Alternatives', AHP.alt, 'alt');
}
function renderOut() {
    const x = weights(AHP.critMatrix);
    const L = AHP.altMatrix.map(weights);
    const Y = AHP.alt.map((_, i) => L.reduce((s, l, c) => s + l[i] * x[c], 0));
    const order = Y.map((_, i) => i).sort((a, b) => Y[b] - Y[a]);
    let t = '<div class="scroll"><table><tr><th>Alternative</th>' + AHP.crit.map(c => `<th>${c}</th>`).join('') + '<th>Total</th></tr>';
    t += '<tr><th>Weight</th>' + x.map(v => `<td>${v.toFixed(2)}</td>`).join('') + '<td>1.00</td></tr>';
    order.forEach(i => { t += `<tr><th>${AHP.alt[i]}</th>` + L.map(l => `<td>${l[i].toFixed(2)}</td>`).join('') + `<td><b>${Y[i].toFixed(3)}</b></td></tr>` });
    t += '</table></div>';
    document.getElementById('out').innerHTML =
        `<h2>2. Compare the criteria</h2>
        <p class="mute">${AHP.goal ? AHP.goal + '. ' : ''}Pick how much more important the row is than the column. 1 is equal, 9 is extremely more important, 1/9 is extremely less.</p>
        ${matrixHTML(AHP.critMatrix, AHP.crit, 'c')}
        <h3>Criteria weights</h3>${barRows(AHP.crit, x)}${constRatioErr(AHP.critMatrix, x)}
        <h2>3. Compare the alternatives</h2>
        <p class="mute">For each criterion, pick how much better the row alternative is than the column alternative.</p>`+
        AHP.crit.map((c, k) => { const w = L[k]; return `<h3>${c}</h3>${matrixHTML(AHP.altMatrix[k], AHP.alt, 'a' + k)}${barRows(AHP.alt, w)}${constRatioErr(AHP.altMatrix[k], w)}` }).join('') +
        `<h2>4. Result</h2>
        <div class="win">${AHP.alt[order[0]]} ranks first</div>
        ${barRows(order.map(i => AHP.alt[i]), order.map(i => Y[i]))}
        <h3>How the total was built</h3>${t}
        <p class="mute">Total = sum of the alternative's score on each criterion times that criterion's weight.</p>`;
}



function renderAll() {
    renderSetup();
    renderOut();
}

document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'ex') {
        example(); return
    }
    if (b.dataset.add) {
        const a = AHP[b.dataset.add];
        if (a.length < 7) {
            a.push((b.dataset.add === 'crit' ? 'Criterion ' : 'Option ') + (a.length + 1));
            sync();
            renderAll();
        }
    }
    else if (b.dataset.rm) {
        const a = AHP[b.dataset.rm];
        if (a.length > 2) {
            a.splice(+b.dataset.i, 1);
            AHP.critMatrix = initMatrix(AHP.crit.length);
            AHP.altMatrix = [];
            sync();
            renderAll()
        }
    }
});
document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'goal') AHP.goal = t.value;
    else if (t.dataset.list) AHP[t.dataset.list][+t.dataset.i] = t.value;
});
document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'goal' || t.dataset.list) {
        renderOut();
        return;
    }
    if (t.tagName !== 'SELECT' || !t.dataset.k) return;
    const v = SCALE[+t.value], i = +t.dataset.i, j = +t.dataset.j;
    const m = t.dataset.k === 'c' ? AHP.critMatrix : AHP.altMatrix[+t.dataset.k.slice(1)];
    m[i][j] = v; m[j][i] = 1 / v;
    const y = window.scrollY;
    renderOut();
    window.scrollTo(0, y);
});
sync();
renderAll();