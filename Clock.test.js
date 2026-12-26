const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const source = fs.readFileSync(process.env.CLOCK_SOURCE || path.join(__dirname, 'Clock.js'), 'utf8');

function clockAt(hours, minutes, seconds) {
    const elements = Object.fromEntries(['hour', 'min', 'sec', 'h', 'm', 's', 'ampm'].map(id => [
        id, { style: {}, innerText: id === 'ampm' ? ' PM' : '00' }
    ]));
    let time = new Date(2026, 0, 1, hours, minutes, seconds);
    const callbacks = [];
    vm.runInNewContext(source, {
        document: { querySelector: selector => elements[selector.slice(1)] },
        Date: class extends Date { constructor() { super(time.getTime()); } },
        setInterval: (callback, delay) => {
            assert.equal(delay, 1000);
            callbacks.push(callback);
        }
    });
    const display = () => [elements.h.innerText, elements.m.innerText, elements.s.innerText, elements.ampm.innerText.trim()].map(String);
    const tick = (h, m, s) => {
        time = new Date(2026, 0, 1, h, m, s);
        callbacks.forEach(callback => callback());
        return display();
    };
    return { display, tick, elements };
}

test('renders both clocks immediately on load', () => {
    const clock = clockAt(9, 5, 8);
    assert.deepEqual(clock.display(), ['09', '05', '08', 'AM']);
    assert.equal(clock.elements.hour.style.transform, 'rotate(272.5deg)');
    assert.equal(clock.elements.min.style.transform, 'rotate(30deg)');
    assert.equal(clock.elements.sec.style.transform, 'rotate(48deg)');
});
test('midnight renders as twelve AM', () => {
    assert.deepEqual(clockAt(0, 0, 0).tick(0, 0, 0), ['12', '00', '00', 'AM']);
});
test('noon renders as twelve PM', () => {
    assert.deepEqual(clockAt(11, 59, 59).tick(12, 0, 0), ['12', '00', '00', 'PM']);
});
test('morning and evening both have the correct period', () => {
    const clock = clockAt(1, 2, 3);
    assert.deepEqual(clock.tick(1, 2, 3), ['01', '02', '03', 'AM']);
    assert.deepEqual(clock.tick(13, 2, 3), ['01', '02', '03', 'PM']);
});
test('timer refreshes correctly across midnight', () => {
    const clock = clockAt(23, 59, 59);
    assert.deepEqual(clock.tick(23, 59, 59), ['11', '59', '59', 'PM']);
    assert.deepEqual(clock.tick(0, 0, 0), ['12', '00', '00', 'AM']);
});
