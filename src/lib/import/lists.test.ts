import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanUrl, isStoreHost, looksBlocked, parseAmazonList, parseCsvList, parseGenericPage, parseListFile, parsePastedList, takeQty, titleFromUrl } from "./lists.ts";

const AMAZON = `<html><body>
<span id="profile-list-name">Mia's Christmas List</span>
<ul id="g-items">
 <li data-id="L1" data-itemId="I1AAA" data-price="5.99" class="a-spacing-none g-item-sortable">
  <h2 class="a-size-base"><a id="itemName_I1AAA" class="a-link-normal" title="Lush Sakura Bath Bomb" href="/dp/B07ABCDEF1/?coliid=I1AAA&amp;colid=L1&amp;psc=1">Lush Sakura Bath Bomb</a></h2>
  <span id="itemRequested_I1AAA" class="a-size-base">4</span>
  <span id="itemPurchased_I1AAA" class="a-size-base">1</span>
  <div class="a-fixed-right-grid-inner"><span id="itemCommentRow_I1AAA"><span id="itemComment_I1AAA">The lavender ones &amp; sakura</span></span></div>
 </li>
 <li data-id="L1" data-itemId="I2BBB" data-price="-Infinity" class="g-item-sortable">
  <a id="itemName_I2BBB" title="Dyson Supersonic Hair Dryer" href="https://www.amazon.com/Dyson-Supersonic/dp/B01ZZZZZZ9?ref=x">Dyson Supersonic Hair Dryer</a>
  <span class="a-price"><span class="a-offscreen">$429.00</span></span>
 </li>
</ul>
<input type="hidden" name="showMoreUrl" value="/hz/wishlist/slv/items?filter=unpurchased&amp;paginationToken=abc&amp;lek=xyz">
</body></html>`;

test("Amazon list: names, links, how many still wanted, comments, prices, next page", () => {
  const l = parseAmazonList(AMAZON, "https://www.amazon.com/hz/wishlist/ls/L1");
  assert.equal(l.name, "Mia's Christmas List");
  assert.equal(l.items.length, 2);
  assert.deepEqual(l.items[0], {
    title: "Lush Sakura Bath Bomb",
    url: "https://www.amazon.com/dp/B07ABCDEF1",
    notes: "The lavender ones & sakura",
    price: 5.99,
    qty: 3,
  });
  assert.equal(l.items[1].qty, 1);
  assert.equal(l.items[1].price, 429);
  assert.equal(l.items[1].url, "https://www.amazon.com/dp/B01ZZZZZZ9");
  assert.equal(l.nextUrl, "https://www.amazon.com/hz/wishlist/slv/items?filter=unpurchased&paginationToken=abc&lek=xyz");
  assert.equal(parseAmazonList(AMAZON + '<div id="endOfListMarker"></div>', "https://www.amazon.com/").nextUrl, null);
});

test("robot check pages are spotted", () => {
  assert.equal(looksBlocked("<html><title>Robot Check</title>Enter the characters you see below captcha</html>"), true);
  assert.equal(looksBlocked(AMAZON), false);
});

test("pasted text: names with quantities, links under names, detail lines", () => {
  const items = parsePastedList(`Bath bombs x4 - lavender
Hair dryer
https://www.amazon.com/Dyson-Supersonic-Hair-Dryer/dp/B01ZZZZZZ9?tag=foo
Size: M
Fuzzy socks
Quantity: 3
Comment: any color but yellow

https://www.etsy.com/listing/123456789/handmade-wool-mittens-for-kids
3x Chapstick ($4)`);
  assert.deepEqual(
    items.map((i) => [i.title, i.qty, i.notes, i.url, i.price]),
    [
      ["Bath bombs", 4, "lavender", null, null],
      ["Hair dryer", 1, "Size: M", "https://www.amazon.com/dp/B01ZZZZZZ9", null],
      ["Fuzzy socks", 3, "any color but yellow", null, null],
      ["handmade wool mittens for kids", 1, null, "https://www.etsy.com/listing/123456789/handmade-wool-mittens-for-kids", null],
      ["Chapstick", 3, null, null, 4],
    ],
  );
});

test("takeQty finds the common ways to say how many", () => {
  assert.deepEqual(takeQty("Socks x3"), { qty: 3, rest: "Socks" });
  assert.deepEqual(takeQty("2x Books"), { qty: 2, rest: "Books" });
  assert.deepEqual(takeQty("Candles qty: 5"), { qty: 5, rest: "Candles" });
  assert.deepEqual(takeQty("Mugs (2)"), { qty: 2, rest: "Mugs" });
  assert.equal(takeQty("Xbox controller").qty, null);
  assert.equal(takeQty("iPhone 15").qty, null);
});

test("CSV exports by header names", () => {
  const items = parseCsvList(`Name,Link,Quantity,Comment,Price
"Bath bombs, lavender",https://www.amazon.com/dp/B07ABCDEF1?x=1,4,"size ""big""",$5.99
,https://www.amazon.com/Cozy-Wool-Socks/dp/B000000001,,,
`);
  assert.deepEqual(items[0], { title: "Bath bombs, lavender", url: "https://www.amazon.com/dp/B07ABCDEF1", notes: 'size "big"', price: 5.99, qty: 4 });
  assert.equal(items[1].title, "Cozy Wool Socks");
  assert.equal(items[1].qty, 1);
});

test("other stores: JSON-LD item lists and single products", () => {
  const html = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"ItemList","itemListElement":[
    {"@type":"ListItem","position":1,"item":{"@type":"Product","name":"LEGO Castle","url":"/p/castle","offers":{"price":"59.99"}}},
    {"@type":"ListItem","position":2,"url":"https://www.target.com/p/fuzzy-throw-blanket/-/A-1"}]}</script>`;
  const l = parseGenericPage(html, "https://www.target.com/gift-registry/x");
  assert.deepEqual(l.items[0], { title: "LEGO Castle", url: "https://www.target.com/p/castle", notes: null, price: 59.99, qty: 1 });
  assert.equal(l.items[1].title, "fuzzy throw blanket");
  const one = parseGenericPage('<meta property="og:type" content="product"><meta property="og:title" content="Cozy Robe">', "https://www.etsy.com/listing/1/robe");
  assert.equal(one.items[0].title, "Cozy Robe");
});

test("files: saved Amazon page, CSV and text", () => {
  assert.equal(parseListFile("list.html", AMAZON).length, 2);
  assert.equal(parseListFile("list.csv", "title,qty\nSocks,2").at(0)?.qty, 2);
  assert.equal(parseListFile("list.txt", "Socks x2\nBooks").length, 2);
});

test("links: store check, clean Amazon links, titles from slugs", () => {
  assert.equal(isStoreHost("www.amazon.com"), true);
  assert.equal(isStoreHost("a.co"), true);
  assert.equal(isStoreHost("evil-amazon.com"), false);
  assert.equal(isStoreHost("169.254.169.254"), false);
  assert.equal(cleanUrl("https://www.amazon.com/gp/product/b07abcdef1/ref=x?th=1"), "https://www.amazon.com/dp/B07ABCDEF1");
  assert.equal(titleFromUrl("https://www.amazon.com/dp/B07ABCDEF1"), null);
  assert.equal(titleFromUrl("https://www.amazon.com/Lush-Bath-Bomb/dp/B07ABCDEF1"), "Lush Bath Bomb");
});
