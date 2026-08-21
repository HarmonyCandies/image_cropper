'use strict';

/**
 * Host-runnable unit tests for EdgeInsets.inflateRect / deflateRect.
 * Mirrors image_cropper/src/main/ets/model/Geometry.ets — no Harmony device required.
 *
 * Run: node --test test/geometry_edge_insets.test.js
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const GEOMETRY_ETS = path.join(
  __dirname,
  '..',
  'image_cropper',
  'src',
  'main',
  'ets',
  'model',
  'Geometry.ets',
);

class Rect {
  constructor(left, top, right, bottom) {
    this.left = left;
    this.top = top;
    this.right = right;
    this.bottom = bottom;
  }
}

class EdgeInsets {
  constructor(left, top, right, bottom) {
    this.left = left;
    this.top = top;
    this.right = right;
    this.bottom = bottom;
  }

  static all(value) {
    return new EdgeInsets(value, value, value, value);
  }
}

function extractMethod(source, methodName) {
  const re = new RegExp(
    `public ${methodName}\\(rect: Rect\\): (\\w+) \\{\\s*` +
      `return new (\\w+)\\(\\s*` +
      `rect\\.left ([+-]) this\\.left,\\s*` +
      `rect\\.top ([+-]) this\\.top,\\s*` +
      `rect\\.right ([+-]) this\\.right,\\s*` +
      `rect\\.bottom ([+-]) this\\.bottom,\\s*` +
      `\\);\\s*\\}`,
  );
  const match = source.match(re);
  assert.ok(match, `Could not parse ${methodName} from Geometry.ets`);
  return {
    declaredReturn: match[1],
    constructedType: match[2],
    apply(insets, rect) {
      const ctor = match[2] === 'Rect' ? Rect : EdgeInsets;
      const applyOp = (rectValue, insetValue, op) =>
        op === '-' ? rectValue - insetValue : rectValue + insetValue;
      return new ctor(
        applyOp(rect.left, insets.left, match[3]),
        applyOp(rect.top, insets.top, match[4]),
        applyOp(rect.right, insets.right, match[5]),
        applyOp(rect.bottom, insets.bottom, match[6]),
      );
    },
  };
}

const geometrySource = fs.readFileSync(GEOMETRY_ETS, 'utf8');
const inflateRect = extractMethod(geometrySource, 'inflateRect');
const deflateRect = extractMethod(geometrySource, 'deflateRect');

EdgeInsets.prototype.inflateRect = function inflateRectFromSource(rect) {
  return inflateRect.apply(this, rect);
};

EdgeInsets.prototype.deflateRect = function deflateRectFromSource(rect) {
  return deflateRect.apply(this, rect);
};

test('Geometry.ets inflateRect declares and constructs Rect, not EdgeInsets', () => {
  assert.equal(inflateRect.declaredReturn, 'Rect');
  assert.equal(inflateRect.constructedType, 'Rect');
  assert.notEqual(inflateRect.declaredReturn, 'EdgeInsets');
  assert.notEqual(inflateRect.constructedType, 'EdgeInsets');
});

test('EdgeInsets.all(5).inflateRect(Rect(10,10,20,20)) → Rect(5,5,25,25), not EdgeInsets', () => {
  const result = EdgeInsets.all(5).inflateRect(new Rect(10, 10, 20, 20));

  assert.ok(result instanceof Rect, `expected Rect, got ${result.constructor.name}`);
  assert.equal(result.constructor, Rect);
  assert.ok(!(result instanceof EdgeInsets), 'inflateRect must not return EdgeInsets');

  assert.equal(result.left, 5);
  assert.equal(result.top, 5);
  assert.equal(result.right, 25);
  assert.equal(result.bottom, 25);
});

test('deflateRect still returns the inset Rect', () => {
  assert.equal(deflateRect.declaredReturn, 'Rect');
  assert.equal(deflateRect.constructedType, 'Rect');

  const result = EdgeInsets.all(5).deflateRect(new Rect(10, 10, 30, 30));

  assert.ok(result instanceof Rect, `expected Rect, got ${result.constructor.name}`);
  assert.equal(result.constructor, Rect);
  assert.ok(!(result instanceof EdgeInsets), 'deflateRect must not return EdgeInsets');

  assert.equal(result.left, 15);
  assert.equal(result.top, 15);
  assert.equal(result.right, 25);
  assert.equal(result.bottom, 25);
});
