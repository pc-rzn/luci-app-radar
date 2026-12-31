'use strict';
'require view';
'require rpc';
'require poll';
'require dom';
'require ui';

var callScan = rpc.declare({ object: 'luci.radar', method: 'scan' });
var callStatus = rpc.declare({ object: 'luci.radar', method: 'status' });
var callApply = rpc.declare({
	object: 'luci.radar', method: 'apply', params: [ 'config' ]
});

var CX = 210, CY = 210, R = 175;
var RINGS = [ 2, 5, 10, 20, 40, 80 ];
var SVGNS = 'http://www.w3.org/2000/svg';

function SE(tag, attrs, kids) {
        var el = document.createElementNS(SVGNS, tag);
        if (attrs)
                for (var k in attrs)
                        el.setAttribute(k, attrs[k]);
        if (kids)
                kids.forEach(function(c) {
                        el.appendChild(typeof c == 'string'
                                ? document.createTextNode(c) : c);
                });
        return el;
}


function rssiToMeters(rssi, freq) {
	var f = Number(freq) || 2437;
	return Math.pow(10, (27.55 - 20 * Math.log10(f) + Math.abs(rssi)) / 20);
}

function freqToChannel(freq) {
        freq = Number(freq) || 0;
        if (freq < 3000)  return Math.round((freq - 2407) / 5);
        if (freq < 5925)  return Math.round((freq - 5000) / 5);
        return Math.round((freq - 5955) / 5) + 1;
}

function macAngle(mac) {
	var h = 5381;
	for (var i = 0; i < mac.length; i++)
		h = ((h * 33) + mac.charCodeAt(i)) >>> 0;
	return (h % 360) * Math.PI / 180;
}

function distRadius(m) {
	var lo = Math.log10(RINGS[0]);
	var hi = Math.log10(RINGS[RINGS.length - 1]);
	var x = Math.log10(Math.min(RINGS[RINGS.length-1], Math.max(RINGS[0], m)));
	return R * (x - lo) / (hi - lo);
}

function bandColor(freq) {
	freq = Number(freq) || 2437;
	if (freq >= 5925) return 'rgb(0,194,209)';
	if (freq >= 4900) return 'rgb(176,108,240)';
	return 'rgb(74,144,242)';
}

return view.extend({
	load: function() {
		return Promise.all([ callStatus(), callScan() ]);
	},

	buildRadar: function() {
		var svg = SE('svg', {
			id: 'radar-svg', width: 420, height: 420, viewBox: '0 0 420 420'
		});
		var s = SE('style');
		s.textContent =
			'@keyframes radar-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}' +
			'.radar-sweep{transform-origin:210px 210px;animation:radar-spin 4s linear infinite}';
		svg.appendChild(s);
		svg.appendChild(SE('circle', { cx: CX, cy: CY, r: R, fill: '#0b1220', stroke: '#2c3e50' }));
		RINGS.forEach(function(d) {
			var r = distRadius(d);
			svg.appendChild(SE('circle', {
				cx: CX, cy: CY, r: r, fill: 'none',
				stroke: 'rgba(79,153,255,0.25)', 'stroke-dasharray': '4 4'
			}));
			svg.appendChild(SE('text', {
				x: CX, y: CY - r - 4, 'text-anchor': 'middle',
				'font-size': 10, fill: '#5a7ea6'
			}, [ d + ' m' ]));
		});
		svg.appendChild(SE('line', { x1: CX - R, y1: CY, x2: CX + R, y2: CY, stroke: 'rgba(79,153,255,0.15)' }));
		svg.appendChild(SE('line', { x1: CX, y1: CY - R, x2: CX, y2: CY + R, stroke: 'rgba(79,153,255,0.15)' }));

		var sweep = SE('g', { 'class': 'radar-sweep' }, [
			SE('path', { d: 'M%d,%d L%d,%d A%d,%d 0 0 1 %d,%d Z'
				.format(CX, CY, CX, CY - R, R, R, CX + 28, CY - R + 24),
				fill: 'rgba(0,255,140,0.14)' }),
			SE('line', { x1: CX, y1: CY, x2: CX, y2: CY - R, stroke: 'rgb(0,255,140)', 'stroke-width': 2 })
		]);
		svg.appendChild(sweep);

		var blips = SE('g', { id: 'radar-blips' });
		svg.appendChild(blips);
		return svg;
	},

	updateBlips: function(aps) {
		var g = document.getElementById('radar-blips');
		if (!g) return;
		while (g.firstChild) g.removeChild(g.firstChild);

		g.appendChild(SE('circle', { cx: CX, cy: CY, r: 5, fill: 'rgb(0,255,140)' }));
		g.appendChild(SE('text', {
			x: CX + 8, y: CY - 8, 'font-size': 11, fill: 'rgb(0,255,140)'
		}, [ 'you' ]));

		(aps || []).forEach(function(ap) {
			var rssi = parseFloat(ap.signal) || -100;
			var freq = Number(ap.freq) || 2437;
			var m = rssiToMeters(rssi, freq);
			var a = macAngle(ap.mac || '');
			var r = distRadius(m);
			var x = CX + r * Math.cos(a);
			var y = CY + r * Math.sin(a);
			var col = bandColor(freq);
			var ssid = (ap.ssid && ap.ssid.length) ? ap.ssid : '(hidden)';

			g.appendChild(SE('circle', {
				cx: x.toFixed(1), cy: y.toFixed(1), r: 6, fill: col,
				stroke: '#0b1220', 'stroke-width': 1.5, opacity: 0.9
			}));
			g.appendChild(SE('text', {
				x: (x + 9).toFixed(1), y: (y + 4).toFixed(1),
				'font-size': 10, fill: '#dbe7f4'
			}, [ ssid.substring(0, 14) ]));
			g.appendChild(SE('text', {
				x: (x + 9).toFixed(1), y: (y + 16).toFixed(1),
				'font-size': 9, fill: '#8fa8c4'
			}, [ 'ch %d \u2022 %dm \u2022 %ddBm'.format(freqToChannel(freq), Math.round(m), rssi) ]));
		});
	},

	pollRadar: function() {
		return callScan().then(L.bind(function(res) {
		this.updateBlips(res && res.networks ? res.networks : []);
		}, this));
	},

	handleApply: function(ev) {
		var cfg = {
			enabled:    this.elEnabled.checked ? '1' : '0',
			interval:   String(parseInt(this.elInterval.value, 10) || 30),
			iterations: String(parseInt(this.elIter.value, 10) || 3),
			signal_min: String(parseInt(this.elSig.value, 10) || -60),
			allow_dfs:  this.elDfs.checked ? '1' : '0'
		};
		return callApply(cfg).then(L.bind(function() {
			return callStatus();
		}, this)).then(L.bind(function(st) {
			this.cronBadge.textContent = st && st.cron_on == '1'
				? '\u2713 cron active' : '\u2717 cron off';
		}, this)).catch(L.bind(function(e) {
			this.cronBadge.textContent = 'apply failed: ' + e.message;
		}, this));
	},

	render: function(data) {
		var st = data[0] || {};
		var self = this;

		var svg = this.buildRadar();
		var radarBox = E('div', { 'class': 'cbi-map' }, [
			E('h3', {}, [ 'Airspace' ]),
			E('div', { 'style': 'text-align:center' }, [ svg ]),
			E('p', { 'style': 'font-size:12px;color:#8fa8c4;text-align:center' }, [
				'Distance estimated from RSSI (free-space model), angle from MAC hash.'
			])
		]);

		var form = E('div', { 'class': 'cbi-section' }, [
			E('h3', {}, [ 'Auto-channel settings' ])
		]);

		this.elEnabled = E('input', { type: 'checkbox' });
		this.elEnabled.checked = (st.enabled == '1');
		form.appendChild(E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, [ 'Auto-channel enabled' ]),
			E('div', { 'class': 'cbi-value' }, [ this.elEnabled ])
		]));

		this.elInterval = E('input', { type: 'number', min: 1, max: 1440,
			value: st.interval || 30 });
		form.appendChild(E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, [ 'Run every (minutes)' ]),
			E('div', { 'class': 'cbi-value' }, [ this.elInterval ])
		]));

		this.elIter = E('input', { type: 'number', min: 1, max: 10,
			value: st.iterations || 3 });
		form.appendChild(E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, [ 'Scans per run' ]),
			E('div', { 'class': 'cbi-value' }, [ this.elIter ])
		]));

		this.elSig = E('input', { type: 'number', min: -95, max: -30,
			value: st.signal_min || -60 });
		form.appendChild(E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, [ 'Min RSSI (dBm)' ]),
			E('div', { 'class': 'cbi-value' }, [ this.elSig ])
		]));

		this.elDfs = E('input', { type: 'checkbox' });
		this.elDfs.checked = (st.allow_dfs == '1');
		form.appendChild(E('div', { 'class': 'cbi-value' }, [
			E('label', { 'class': 'cbi-value-title' }, [ 'Allow DFS channels (52+)' ]),
			E('div', { 'class': 'cbi-value' }, [ this.elDfs ])
		]));

		this.cronBadge = E('span', { 'style': 'margin-left:10px;color:#8fa8c4' }, [
			st.cron_on == '1' ? '\u2713 cron active' : '\u2717 cron off'
		]);

		form.appendChild(E('div', { 'class': 'cbi-value' }, [
			E('button', {
				'class': 'cbi-button cbi-button-apply',
				'click': ui.createHandlerFn(this, 'handleApply')
			}, [ 'Save & apply' ]),
			E('button', {
				'class': 'cbi-button cbi-button-action',
				'click': ui.createHandlerFn(this, function() {
					return this.pollRadar();
				})
			}, [ 'Rescan now' ]),
			this.cronBadge
		]));


                var radiosTable = E('div', { 'class': 'cbi-map' }, [
                        E('h3', {}, [ 'Radios' ])
                ]);
                var table = E('table', { 'class': 'table' });
                table.appendChild(E('tr', { 'class': 'tr table-titles' }, [
                        E('th', {}, [ 'Radio' ]), E('th', {}, [ 'Band' ]),
                        E('th', {}, [ 'Interface' ]), E('th', {}, [ 'Channel' ])
                ]));
                (st.radios || []).forEach(function(rd) {
                        table.appendChild(E('tr', {}, [
                                E('td', {}, [ rd.radio || '' ]),
                                E('td', {}, [ rd.band || '?' ]),
                                E('td', {}, [ rd.ifname || '-' ]),
                                E('td', {}, [ rd.channel || 'auto' ])
                        ]));
                });
                radiosTable.appendChild(table);

		var body = E('div', { 'class': 'cbi-map', 'style': 'display:flex;flex-wrap:wrap;gap:16px' }, [
			E('div', { 'style': 'flex:1;min-width:440px' }, [ radarBox ]),
			E('div', { 'style': 'flex:1;min-width:340px' }, [ form, radiosTable ])
		]);

		poll.add(L.bind(this.pollRadar, this), 5);
		this.updateBlips(data[1] && data[1].networks ? data[1].networks : []);
		return body;
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
