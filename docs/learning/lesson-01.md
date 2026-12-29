# Lesson 1: The big picture

This is Chapter 1 of the course. Taught on 29 December 2026, waiting for the student's answers.

Read these first; they are not repeated here:

- [The problem, the users and what the app must do](architecture.md#1-the-problem)
- [The big picture, as a diagram](architecture.md#3-the-big-picture)
- [How the project grew](journey.md)

## 1. From a shop problem to code

A requirement starts as a sentence somebody says in the shop. It is finished when the code makes it true every time.

| Said in the shop | Requirement | Where the code keeps it |
| --- | --- | --- |
| "We sold tomatoes we did not have" | Stock never goes below zero | `record()` in [InventoryService.java](../../backend/src/main/java/com/tazatokri/inventory/InventoryService.java) |
| "The bag weighed less than they ordered" | The customer pays for the packed weight | `pack()` in [OrderFlowService.java](../../backend/src/main/java/com/tazatokri/order/OrderFlowService.java) |
| "Did the rider really deliver it?" | Delivery needs the customer's code, or the shop's approval | `deliver()` in [DeliveryService.java](../../backend/src/main/java/com/tazatokri/delivery/DeliveryService.java) |

Three words to know:

- **Functional requirement:** what the app does. Example: the owner can cancel a wrong bill.
- **Non-functional requirement:** how well it does it. Example: every screen works on a phone 360 px wide.
- **MVP** (minimum viable product): the smallest version that is really useful. For a shop that could be vegetables, prices,
  stock and counter bills. Recipes with AI are not part of an MVP.

## 2. One order, with numbers

Meena is made up. She orders 2 kg tomatoes at ₹40 and 1 kg okra at ₹80, cash on delivery. The delivery fee is the default from
`application.properties`: ₹30 below ₹300. The owner can change it in *Store Settings*.

| Step | Who | What happens | Bill | Tomato stock |
| --- | --- | --- | --- | --- |
| `PLACED` | Customer | The server works out the price and takes the stock: 80 + 80 + 30 | ₹190 | −2 kg |
| `CONFIRMED` | Staff | They accept the order | ₹190 | |
| `PACKED` | Staff | The tomatoes weigh 1.9 kg: 76 + 80 + 30 | ₹186 | +0.1 kg |
| `OUT_FOR_DELIVERY` | Rider | The delivery starts | ₹186 | |
| `DELIVERED` | Rider | Meena's code is checked, the cash is collected | ₹186 | |

Later the rider hands over the cash and the owner records it. All allowed steps, also the ones that go wrong, are in
[The life of an order](architecture.md#7-the-life-of-an-order).

With online payment the order first waits as `PENDING_PAYMENT`. By default, after about 17 minutes without payment, a timed job
asks Razorpay once more. If nothing was paid, it cancels the order and the stock goes back.

## 3. How the areas connect

Stock is in the middle. Everything that moves vegetables goes through `InventoryService`.

```mermaid
flowchart LR
  P["purchase<br/>vegetables arrive"] -->|"plus"| I["inventory<br/>stock movements"]
  X["cancelled bill or order"] -->|"plus"| I
  I -->|"minus"| S["sales<br/>counter bill"]
  I -->|"minus"| O["order<br/>online order"]
  I -->|"minus"| W["wastage"]
  I --> R["reports and buy list<br/>only read"]
```

The arrows show where vegetables go: into the stock, or out of it. The counter and the online shop use the same list of
movements, so they cannot disagree.

## 4. Explaining it to others

| Listener | What to say |
| --- | --- |
| Family and friends | It is an app for our vegetable shop. People can order from their phone, and we use the same app for billing, stock and the day's cash. |
| Colleagues and managers | It brings counter sales, online orders, delivery, stock and daily cash into one system, in English, Marathi and Hindi. The owner sees what sold, what is left and how much cash there should be. |
| Engineers | It is a modular monolith: React and TypeScript, a Spring Boot REST API and a MySQL-compatible database. Stock is a list of movements. Each change locks the vegetable's row inside a transaction, so two sales cannot take the same kilo. |
| Interviewer, 30 seconds | I built TazaTokri for my family's vegetable shop. It handles counter bills, online orders, delivery, stock and cash closing. The interesting part is correctness: counter and online sales share the same stock, and the final bill depends on the packed weight. We are now preparing a pilot with 20 customers. |

Say these in your own words. Do not claim customer numbers: the pilot is not finished, and online payment still uses
Razorpay's test key.

## 5. Summary

1. The main job is one correct record of stock, orders and money.
2. The website shows, the server decides, the database remembers.
3. Stock goes down when the order is placed, and packing corrects it.
4. The website sends what and how many, never a price.
5. Requirements say what the app does (functional) and how well (non-functional).

## 6. Questions

Answer in your own words. A short or wrong answer is fine: it shows what to teach next.

1. Your neighbour asks: "Why not just use a notebook?" What do you say?
2. Why does stock go down at `PLACED` and not at `DELIVERED`? What could go wrong otherwise?
3. The website already shows the total. Why does the server work it out again?
4. Functional or non-functional? (a) Staff can replace a missing item. (b) Buttons are at least 44 px. (c) Stock never goes
   below zero.
5. Harder: the app accepts every valid PIN code in India. Is that a good requirement for fresh vegetables? What would you ask
   the owner?

**Exercise:** write the 5 or 6 lines about how TazaTokri began, at the top of [journey.md](journey.md#before-the-first-commit).

## 7. My answers

Filled in by the student. The teacher's corrections come below each answer.
