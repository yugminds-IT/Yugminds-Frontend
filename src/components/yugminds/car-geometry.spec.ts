import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { edgesByAngle, weldByPosition } from "./car-geometry.ts";

test("edgesByAngle matches three's EdgesGeometry exactly", () => {
  const shapes = [
    new THREE.BoxGeometry(1, 2, 3, 2, 2, 2),
    new THREE.TorusKnotGeometry(1, 0.3, 64, 8),
    new THREE.CylinderGeometry(1, 0.5, 2, 24, 3, true), // open: has boundary edges
    new THREE.SphereGeometry(1, 16, 12).toNonIndexed(),
  ];
  for (const g of shapes) {
    for (const angle of [1, 20, 60]) {
      const want = new THREE.EdgesGeometry(g, angle).attributes.position.array;
      const got = edgesByAngle(g, angle).attributes.position.array;
      assert.deepEqual(Array.from(got), Array.from(want), `${g.type} at ${angle}°`);
    }
  }
});

test("weldByPosition joins coincident corners and keeps every triangle where it was", () => {
  const g = new THREE.SphereGeometry(1, 24, 16).toNonIndexed();
  g.deleteAttribute("normal");
  const w = weldByPosition(g);
  assert.ok(w.attributes.position.count < g.attributes.position.count / 3, "shared corners were joined");
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < g.attributes.position.count; i++) {
    a.fromBufferAttribute(g.attributes.position, i);
    b.fromBufferAttribute(w.attributes.position, w.index!.getX(i));
    assert.ok(a.distanceTo(b) < 2e-4, `corner ${i} moved`);
  }
});
