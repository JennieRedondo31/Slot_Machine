# Royal Jackpot

## Members:
## **1. Lian Suzaine Sultan**
## **2. Jennie Lou L. Redondo**

This is our slot machine game project. It's a casino card-themed slot machine that you can play in the browser. Made using just HTML, CSS, and JavaScript (no frameworks, no libraries, just plain code).

## What it does (Features)

When you open the game, it asks for your name first, then asks how many credits you want to start with (you can pick 100/250/500/1000 or type your own amount). After that you're in the actual game where you can spin 3 reels and try to match card symbols to win credits.

Symbols we used:
- ♣ Club
- ♦ Diamond
- ♠ Spade
- ♥ Heart
- JACKPOT (text, this one is the big prize)

If you land 3 of the same symbol across the 3 reels you win big (a "triple"), and if you get 2 of the same symbol anywhere among the 3 you still win a smaller amount (a "pair"). There's also a Paytable button so you can see how much each combo pays.

**Other features we added:**
- Bet amount can go up/down or you can hit Max Bet
- Auto Spin button so it keeps spinning by itself
- A gold jackpot celebration overlay that pops up over the reels whenever you land a triple match — shows the win amount, some confetti shapes, and a "Deal again" button
- Out of Credits popup when you run out, so you can restock 100 credits or start over as a new player
- Every button (Deal, bet +/−, Max Bet, Paytable, Auto Spin) uses the same gold pill style so the whole table feels consistent

## How the code works (the important parts)

### Randomness

We used something called "weighted random" for picking symbols instead of a plain random pick. Every symbol has a weight number, and the higher the weight, the more likely it shows up. What happens is we add up all the weights, roll a random number in that range, then go through the symbols one by one subtracting their weight until we land on one. It's basically like a raffle where some names have more tickets in the box than others. JACKPOT has the lowest weight since it's the rarest, highest-paying symbol.

### Spinning animation

For each reel, we don't build a long scrolling strip — instead we keep it simple:
1. The result for all 3 reels is decided immediately, before any animation starts. The animation is purely visual; the outcome is already fixed.
2. While a reel is "spinning," we rapidly swap in random symbols every 80ms (using `setInterval`) so it looks like it's flickering through possibilities.
3. After that reel's spin time runs out, we stop the flicker and lock in the real result symbol.

Each reel stops at a different time (900ms, 1300ms, then 1700ms) instead of all at once, so it still gets that classic "click, click, click" slot machine rhythm even without a full scrolling strip.

### Checking for a win

After all 3 reels stop, we check the results:
- if all 3 match → triple win, pays the most (`payout3` × bet)
- if any 2 out of the 3 match → pair win, smaller payout (`payout2` × bet)
- if nothing matches → no win

If the triple match happens to land, the gold jackpot overlay pops up over the table showing the symbol and the amount won — it says "Jackpot!" specifically when the matched symbol is the JACKPOT text symbol, and "[Symbol] triple!" for any other triple.

### Spin flow overall

Bet gets deducted first (before spinning, so you can't spin without enough credits), buttons get disabled while spinning so you can't double click, then it waits for all 3 reels to finish, checks the win, updates credits/UI, and if Auto Spin is on it calls itself again after a short delay — unless the jackpot overlay is open, in which case it waits for you to tap "Deal again" first.

## Partition of Works

- **Lian Suzaine Sultan** - JavaScript logic part 1 (reel handling, spin flow, win checking)
- **Jennie Lou L. Redondo** - JavaScript logic part 2 (randomness, auto spin, jackpot overlay)

(fill in actual names before submitting)

## How to run it

Just open `index.html` in a browser. No installs needed, everything is plain HTML/CSS/JS.
