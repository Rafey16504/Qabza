# Post 2: the thinking behind it

**Status**: Posted (the text was edited when posting; the copy below is the draft) · **Media**: carousel `../media/02-architecture/out/qabza-post-2-carousel.pdf` (upload as a document;
title it "How do you turn a walk into a game?"). Screens wait for post 3.

## Text

𝗛𝗼𝘄 𝗱𝗼 𝘆𝗼𝘂 𝘁𝘂𝗿𝗻 𝗮 𝘄𝗮𝗹𝗸 𝗶𝗻𝘁𝗼 𝗮 𝗴𝗮𝗺𝗲?
A couple of days ago I shared that I'm building Qabza: you move, and the ground you cover on the real map becomes yours.
The idea came from my fitness challenges. What kept me going was never the numbers, it was having something on the line. So before writing much code, I spent a lot of time on one question: 𝗵𝗼𝘄 𝗱𝗼 𝘆𝗼𝘂 𝗺𝗮𝗸𝗲 𝗮 𝗴𝗮𝗺𝗲 𝗽𝗹𝗮𝘆𝗲𝗱 𝗼𝗻 𝗿𝗲𝗮𝗹 𝘀𝘁𝗿𝗲𝗲𝘁𝘀 𝗳𝗲𝗲𝗹 𝗳𝗮𝗶𝗿?
Here's what I worked through 👇
𝟭. 𝗪𝗵𝗲𝗿𝗲 𝘆𝗼𝘂 𝗴𝗼, 𝗻𝗼𝘁 𝘄𝗵𝗲𝗿𝗲 𝘁𝗵𝗲 𝗿𝗼𝗮𝗱𝘀 𝗴𝗼. Most apps snap you to the road. I didn't want that. Cut across a park, circle a building, run laps of a ground: if you moved there, it counts.
𝟮. 𝗧𝘄𝗼 𝘄𝗮𝘆𝘀 𝘁𝗼 𝗰𝗹𝗮𝗶𝗺. Walk anywhere and a narrow strip along your path is yours. Close a loop and everything inside is yours too. How wide should that strip be? Too wide and two people on opposite sides of a building fight by accident. Real walks will decide.
𝟯. 𝗡𝗼 𝘀𝘁𝗲𝗮𝗹𝗶𝗻𝗴 𝗮 𝘄𝗵𝗼𝗹𝗲 𝗻𝗲𝗶𝗴𝗵𝗯𝗼𝘂𝗿𝗵𝗼𝗼𝗱. If territory were one big shape, someone could cut a line through yours and take it all. So behind the scenes the city is split into tiny squares, and you take only the squares you actually covered.
𝟰. 𝗪𝗵𝗲𝗻 𝘁𝘄𝗼 𝗽𝗲𝗼𝗽𝗹𝗲 𝘄𝗮𝗻𝘁 𝘁𝗵𝗲 𝘀𝗮𝗺𝗲 𝘀𝘁𝗿𝗲𝗲𝘁. I weighed defence windows, sieges that need several visits, and land that slowly fades. I chose the simplest: the most recent claim wins. To keep your ground, keep moving.
𝟱. 𝗧𝗵𝗲 𝗽𝗵𝗼𝗻𝗲 𝗿𝗲𝗰𝗼𝗿𝗱𝘀, 𝘁𝗵𝗲 𝘀𝗲𝗿𝘃𝗲𝗿 𝗱𝗲𝗰𝗶𝗱𝗲𝘀. Your phone never says what you own. Otherwise the game is one hacked app away from someone owning all of Lahore.
𝟲. 𝗕𝗮𝗱 𝗚𝗣𝗦 𝗲𝗮𝗿𝗻𝘀 𝗹𝗲𝘀𝘀, 𝗻𝗲𝘃𝗲𝗿 𝗺𝗼𝗿𝗲. Phones drift and jump. A shaky signal should never win you land, and fake GPS or a car ride shouldn't either.
𝟳. 𝗬𝗼𝘂𝗿 𝗿𝗼𝘂𝘁𝗲 𝘀𝘁𝗮𝘆𝘀 𝘆𝗼𝘂𝗿𝘀. A running route can show where you live. Other players should only ever see territory, never your path.
That's the thinking. The building has been happening alongside it, and 𝗻𝗲𝘅𝘁 𝘁𝗶𝗺𝗲 𝗜'𝗹𝗹 𝘀𝗵𝗼𝘄 𝘆𝗼𝘂 𝘄𝗵𝗮𝘁 𝗶𝘁 𝗹𝗼𝗼𝗸𝘀 𝗹𝗶𝗸𝗲.
Quick question for the runners and walkers: would you rather defend your ground, or go take someone else's? 👇

#BuildInPublic #GameDesign #AppDevelopment #Fitness #Pakistan #StartupJourney

---

## Notes

- Kept out on purpose (post 3+): screens, how far the build is, exact numbers (strip width, thresholds, retention days).
- Slides are made by `../media/02-architecture/make_carousel.py`; edit the text there and re-run to change them.
