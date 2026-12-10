import { parseVCards } from "./vcard.ts";
import { parseNoteFile, matchPerson } from "./notes.ts";
import { test } from "node:test";
import assert from "node:assert/strict";

test("contacts and notes parse", () => {
const apple = `BEGIN:VCARD\r\nVERSION:3.0\r\nPRODID:-//Apple Inc.//iPhone OS 26.1//EN\r\nN:Lane;Mary;;;\r\nFN:Mary Lane\r\nTEL;type=CELL;type=VOICE;type=pref:(555) 123-4567\r\nTEL;type=HOME;type=VOICE:555 999 0000\r\nBDAY;X-APPLE-OMIT-YEAR=1604:1604-03-15\r\nitem1.X-ABDATE;type=pref:2001-06-12\r\nitem1.X-ABLabel:_$!<Anniversary>!$_\r\nPHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQAAAQABAAD\r\n abcdefg\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:3.0\r\nN:Smith;John;;;\r\nTEL;type=HOME:+1 555-222-3333\r\nBDAY:1985-11-02\r\nEND:VCARD\r\n`;
const v4 = `BEGIN:VCARD\nVERSION:4.0\nFN:Ana Ruiz\nBDAY:--0704\nANNIVERSARY:20100809\nTEL;TYPE="cell,voice";VALUE=uri:tel:+1-555-555-0101\nEND:VCARD`;
const v21 = `BEGIN:VCARD\nVERSION:2.1\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:M=C3=BCller;J=C3=BCrgen\nTEL;CELL:5551234\nEND:VCARD`;
const c = [...parseVCards(apple), ...parseVCards(v4), ...parseVCards(v21)];
assert.deepEqual(c[0], { name: "Mary Lane", phone: "5551234567", birthday: "2000-03-15", anniversary: "2001-06-12", photo: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAADabcdefg" });
assert.deepEqual(c[1], { name: "John Smith", phone: "+15552223333", birthday: "1985-11-02", anniversary: null, photo: null });
assert.deepEqual(c[2], { name: "Ana Ruiz", phone: "+15555550101", birthday: "2000-07-04", anniversary: "2010-08-09", photo: null });
assert.equal(c[3].name, "Jürgen Müller");

const md = `---\ntags: gifts\n---\n# Christmas gifts\n\n## Mom\n- [ ] Pottery class $90\n- [Wool slippers](https://example.com/slippers) - size 8\n  - navy or grey\n\n## Dad's list\n* https://www.example.com/grill-tool\n* [[Book Ideas|Mystery novel]]\n\nEmma:\n1. LEGO Botanicals ($60)\n2. Art set — the big one\n`;
const s = parseNoteFile("Gifts.md", md);
assert.equal(s.length, 3);
assert.equal(s[0].heading, "Mom");
assert.deepEqual(s[0].items[0], { title: "Pottery class", url: null, notes: null, price: 90 });
assert.deepEqual(s[0].items[1], { title: "Wool slippers", url: "https://example.com/slippers", notes: "size 8; navy or grey", price: null });
assert.equal(s[1].heading, "Dad's list");
assert.equal(s[1].items[0].title, "example.com");
assert.equal(s[1].items[1].title, "Mystery novel");
assert.equal(s[2].heading, "Emma");
assert.deepEqual(s[2].items[0], { title: "LEGO Botanicals", url: null, notes: null, price: 60 });
assert.deepEqual(s[2].items[1], { title: "Art set", url: null, notes: "the big one", price: null });

const appleNote = `Jake\nHeadphones\nSkateboard https://shop.example.com/board\nGift card $50`;
const a = parseNoteFile("Jake.md", appleNote);
assert.equal(a[0].heading, "Jake"); assert.equal(a[0].items.length, 3); assert.equal(a[0].items[2].price, 50);

const plain = parseNoteFile("Grandma.txt", "- cookbook\n- warm socks");
assert.equal(plain[0].heading, "Grandma"); assert.equal(plain[0].items.length, 2);

const html = parseNoteFile("Sarah.html", `<html><body><h1>Sarah</h1><ul><li>Scarf &amp; hat</li><li><a href="https://ex.com/a">Earrings</a></li></ul></body></html>`);
assert.equal(html[0].heading, "Sarah"); assert.equal(html[0].items[0].title, "Scarf & hat"); assert.equal(html[0].items[1].url, "https://ex.com/a");

const keep = parseNoteFile("Tom.json", JSON.stringify({ title: "Tom", listContent: [{ text: "Drill" }, { text: "Gloves" }] }));
assert.equal(keep[0].heading, "Tom"); assert.equal(keep[0].items.length, 2);

const people = [{ id: "1", name: "Mom" }, { id: "2", name: "Dad" }, { id: "3", name: "Emma Lane" }];
assert.equal(matchPerson("Dad's list", people)?.id, "2");
assert.equal(matchPerson("Gifts for Mom", people)?.id, "1");
assert.equal(matchPerson("emma lane", people)?.id, "3");
assert.equal(matchPerson("Christmas gifts", people), null);

});

test("contact photos", () => {
  const v4 = `BEGIN:VCARD\nVERSION:4.0\nFN:Pat\nPHOTO:data:image/png;base64,iVBORw0KGgoAAAANSUhEUg\n AAAAE=\nEND:VCARD`;
  const v21 = `BEGIN:VCARD\nVERSION:2.1\nFN:Lou\nPHOTO;JPEG;ENCODING=BASE64:/9j/4AAQSkZJRgABAQ\n AAAQ==\nEND:VCARD`;
  const web = `BEGIN:VCARD\nVERSION:3.0\nFN:Web\nPHOTO;VALUE=uri:https://example.com/a.jpg\nEND:VCARD`;
  const [a, b, c] = [...parseVCards(v4), ...parseVCards(v21), ...parseVCards(web)];
  assert.equal(a.photo, "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAE=");
  assert.equal(b.photo, "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ==");
  assert.equal(c.photo, null);
});
