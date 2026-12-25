/**
 * Initial Dummy Data
 * -----------------------------------------------------------
 * Displayed on first start before connecting Google Sheets or
 * editing in the /admin panel. All items can be edited, sorted,
 * or removed from /admin.
 */
window.DEFAULT_SITE_DATA = {
  settings: {
    siteName: "TerraTrail Expeditions",
    siteTagline: "Curated Mountain & Cultural Journeys",
    contactEmail: "hello@terratrail.example",
    contactPhone: "+1 (555) 234-8910",
    whatsappNumber: "15552348910",
    footerNote: "Crafted for unforgettable small-group & private guided adventures."
  },

  bannerImages: [
    {
      id: "bnr-1",
      sortOrder: 1,
      title: "Highland Peaks at Sunrise",
      imageUrl: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1800&q=80",
      driveFileId: "",
      updatedAt: "2026-12-25T10:00:00Z"
    },
    {
      id: "bnr-2",
      sortOrder: 2,
      title: "Turquoise Coastal Horizons",
      imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=80",
      driveFileId: "",
      updatedAt: "2026-12-25T10:05:00Z"
    },
    {
      id: "bnr-3",
      sortOrder: 3,
      title: "Ancient Valley Ridges",
      imageUrl: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1800&q=80",
      driveFileId: "",
      updatedAt: "2026-12-25T10:10:00Z"
    },
    {
      id: "bnr-4",
      sortOrder: 4,
      title: "Misty Cedar Rainforest",
      imageUrl: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1800&q=80",
      driveFileId: "",
      updatedAt: "2026-12-25T10:15:00Z"
    }
  ],

  packages: [
    {
      id: "pkg-1",
      sortOrder: 1,
      title: "Emerald Valley & Ridge Traverse",
      location: "Northern Highlands",
      duration: "5 Days / 4 Nights",
      price: "$890",
      badge: "Most Popular",
      coverImage: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
      detailImages: [
        "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1000&q=80"
      ],
      shortDescription: "Trek across alpine meadows, glacial streams, and panoramic mountain ridges with locally sourced camp meals and boutique lodge stays.",
      fullDescription: "Designed for travelers who want raw mountain scenery without sacrificing comfort. Over five thoughtfully paced days, we follow ancient shepherd trails through cedar forests, cross sunlit high passes, and end each evening beside warm hearths in family-run alpine lodges. Your guide handles every detail—from route logistics and cultural introductions to sunrise photography stops.",
      highlights: [
        "Guided sunrise hike to Eagle's Crest panoramic viewpoint (2,850m)",
        "Private visit to a heritage mountain village and artisan bakery",
        "Small group size capped at 8 travelers for an intimate pace",
        "All trail snacks, farm-to-table dinners, and lodge transfers included"
      ],
      inclusions: "4 nights boutique mountain lodges, all breakfasts & dinners, certified local guide, ground transport, park permits",
      itinerary: [
        {
          id: "day-1-1",
          day: 1,
          title: "Arrival & Cedar Forest Trailhead",
          images: [
            "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Morning pickup and scenic drive into the Northern Highlands base valley",
            "Gentle 4 km acclimatization walk through fragrant old-growth cedar groves",
            "Welcome mountain dinner and trip briefing by the fireplace"
          ]
        },
        {
          id: "day-1-2",
          day: 2,
          title: "Alpine Meadows & Mirror Tarn",
          images: [
            "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Follow historic shepherd paths across wildflower meadows",
            "Lakeside picnic beside Mirror Tarn with photography guidance",
            "Overnight stay in a family-run stone alpine lodge"
          ]
        },
        {
          id: "day-1-3",
          day: 3,
          title: "Eagle's Crest Sunrise & Heritage Village",
          images: [
            "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Early sunrise trek to Eagle's Crest panoramic viewpoint (2,850m)",
            "Descend into a traditional stone village and visit an artisan bakery",
            "Evening cultural tea tasting with local hosts"
          ]
        }
      ],
      active: true,
      updatedAt: "2026-12-20T10:00:00Z"
    },
    {
      id: "pkg-2",
      sortOrder: 2,
      title: "Coastal Cliffs & Hidden Coves Discovery",
      location: "Azure Peninsula",
      duration: "3 Days / 2 Nights",
      price: "$540",
      badge: "Weekend Escape",
      coverImage: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
      detailImages: [
        "https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1000&q=80"
      ],
      shortDescription: "Walk dramatic limestone cliff paths, kayak turquoise sea caves, and dine on freshly caught seafood overlooking sunset coves.",
      fullDescription: "Swap crowded beaches for secret coastal paths known mostly to local fishermen. This three-day coastal journey blends gentle cliffside walks with clear-water kayaking and unhurried afternoons in historic harbor towns. Ideal for solo travelers, couples, and families looking for an active yet relaxing escape.",
      highlights: [
        "Guided sea-kayaking excursion into glowing limestone arches",
        "Golden-hour cliff walk along the Old Lighthouse Trail",
        "Tasting dinner at a cliffside family vineyard",
        "Optional wild swimming stops in sheltered turquoise bays"
      ],
      inclusions: "2 nights seaside guesthouse, kayak & safety gear, daily breakfast, 1 vineyard tasting dinner, local guide",
      itinerary: [
        {
          id: "day-2-1",
          day: 1,
          title: "Old Lighthouse Trail & Cliff Sunset",
          images: [
            "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Check into your seaside guesthouse overlooking Azure Bay",
            "Golden-hour guided hike along the limestone cliffs to the Old Lighthouse",
            "Fresh coastal seafood dinner by the harbor"
          ]
        },
        {
          id: "day-2-2",
          day: 2,
          title: "Sea Caves Kayaking & Vineyard Tasting",
          images: [
            "https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Guided morning kayak paddle through glowing sea arches and coves",
            "Optional swim stop in a sheltered turquoise lagoon",
            "Sunset tasting dinner at a family cliffside vineyard"
          ]
        }
      ],
      active: true,
      updatedAt: "2026-12-21T12:30:00Z"
    },
    {
      id: "pkg-3",
      sortOrder: 3,
      title: "Ancient Trade Route & Heritage Odyssey",
      location: "Old Silk Foothills",
      duration: "7 Days / 6 Nights",
      price: "$1,350",
      badge: "Cultural Immersion",
      coverImage: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80",
      detailImages: [
        "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=80"
      ],
      shortDescription: "Journey through centuries-old stone monasteries, terraced valleys, spice bazaars, and traditional weaving workshops.",
      fullDescription: "Step into living history along a storied caravan corridor. This seven-day cultural expedition connects bustling morning markets, hillside monasteries, and quiet river valleys. You will share tea with master weavers, learn regional cooking techniques, and explore breathtaking landscapes far off the standard tourist circuit.",
      highlights: [
        "Private morning tour of 14th-century hillside monasteries",
        "Hands-on traditional culinary workshop with a local host family",
        "Scenic valley drive across three historic mountain passes",
        "Evening stargazing session in the high desert plateau"
      ],
      inclusions: "6 nights heritage boutique stays, private vehicle & driver, lead cultural guide, entry fees, daily breakfast & 4 dinners",
      itinerary: [
        {
          id: "day-3-1",
          day: 1,
          title: "Bazaars & 14th-Century Monasteries",
          images: [
            "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Private morning visit to hillside stone monasteries before crowds arrive",
            "Guided walk through spice markets and historic caravan courtyards",
            "Evening traditional cooking workshop with a local host family"
          ]
        },
        {
          id: "day-3-2",
          day: 2,
          title: "High Passes & Stargazing Plateau",
          images: [
            "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Scenic valley drive across three historic mountain passes",
            "Tea and weaving demonstration with master village artisans",
            "Guided night-sky stargazing on the high desert plateau"
          ]
        }
      ],
      active: true,
      updatedAt: "2026-12-22T09:15:00Z"
    },
    {
      id: "pkg-4",
      sortOrder: 4,
      title: "Misty Forest & Waterfall Sanctuary",
      location: "Cascade Reserve",
      duration: "2 Days / 1 Night",
      price: "$320",
      badge: "Nature Retreat",
      coverImage: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80",
      detailImages: [
        "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1000&q=80"
      ],
      shortDescription: "Immerse yourself in mossy old-growth rainforests, hidden tiered waterfalls, and tranquil eco-cabin mornings.",
      fullDescription: "Reconnect with the quiet rhythm of nature on this restorative two-day forest immersion. Follow shaded trails lined with giant ferns to three secluded waterfalls, learn forest ecology and bird calls from your naturalist guide, and unwind in a cedar eco-cabin surrounded by misty pines.",
      highlights: [
        "Guided naturalist walk through old-growth cedar groves",
        "Picnic lunch beside the Twin Veil Waterfalls",
        "Dawn birdwatching and herbal tea on the cabin deck",
        "Beginner-friendly pace suitable for all fitness levels"
      ],
      inclusions: "1 night forest eco-cabin, all meals, naturalist guide, reserve conservation fee",
      itinerary: [
        {
          id: "day-4-1",
          day: 1,
          title: "Rainforest Walk & Twin Veil Waterfalls",
          images: [
            "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1000&q=80",
            "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Naturalist-led walk beneath mossy giant cedars and tree ferns",
            "Riverside picnic lunch beside the Twin Veil Waterfalls",
            "Relaxing evening in a private forest eco-cabin"
          ]
        },
        {
          id: "day-4-2",
          day: 2,
          title: "Dawn Birdwatching & Sanctuary Ridge",
          images: [
            "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1000&q=80"
          ],
          bullets: [
            "Early morning herbal tea and birdwatching from the cabin deck",
            "Short panoramic trail walk before comfortable return transfer"
          ]
        }
      ],
      active: true,
      updatedAt: "2026-12-23T08:00:00Z"
    }
  ],

  about: {
    guideName: "Aarav Pradhan",
    guideTitle: "Founder & Certified Lead Expedition Guide",
    tagline: "12+ years guiding travelers safely through hidden trails, mountain passes, and living local cultures.",
    photo: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80",
    coverBanner: "https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=1400&q=80",
    bio: "Growing up in the foothills of the northern ranges, I learned early that the best journeys aren't rushed—they unfold through genuine conversations, quiet viewpoints, and deep respect for the land.\n\nOver the past decade, I have led more than 350 private and small-group expeditions across alpine valleys, coastal peninsulas, and heritage trade routes. Whether you are planning your very first multi-day trek or seeking a custom photography route off the beaten path, my mission is to craft an authentic, safe, and deeply memorable experience tailored to your pace.",
    experienceYears: "12+ Years",
    toursCompleted: "350+ Trips",
    languages: "English, Hindi, Nepali, Spanish",
    location: "Based in Northern Highlands",
    certifications: "Wilderness First Responder (WFR), Certified Mountain Leader, Leave No Trace Trainer",
    highlights: [
      {
        id: "abt-1",
        sortOrder: 1,
        title: "Safety & Wilderness Certified",
        description: "Trained in Wilderness First Responder protocols, altitude awareness, and real-time weather planning for complete peace of mind."
      },
      {
        id: "abt-2",
        sortOrder: 2,
        title: "Rooted in Local Communities",
        description: "Every itinerary partners directly with family-owned lodges, local artisans, and regional growers so your travel supports the community."
      },
      {
        id: "abt-3",
        sortOrder: 3,
        title: "Tailored Small-Group Pace",
        description: "No rigid tour buses or rushed checklists—every trip adapts to your curiosity, photography goals, and comfort level."
      }
    ],
    updatedAt: "2026-12-23T10:00:00Z"
  },

  albums: [
    {
      id: "alb-1",
      sortOrder: 1,
      title: "Highland Peaks & Passes",
      location: "Northern Highlands",
      date: "Autumn 2026",
      description: "Golden ridge lines, misty morning camps, and sweeping alpine horizons from our Emerald Valley traverses.",
      coverImage: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80",
      updatedAt: "2026-12-20T10:00:00Z"
    },
    {
      id: "alb-2",
      sortOrder: 2,
      title: "Coastal Horizons",
      location: "Azure Peninsula",
      date: "Summer 2026",
      description: "Sunlit limestone arches, turquoise coves, and golden sunsets captured along our coastal voyages.",
      coverImage: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80",
      updatedAt: "2026-12-21T10:00:00Z"
    },
    {
      id: "alb-3",
      sortOrder: 3,
      title: "Heritage & Forest Trails",
      location: "Cascade & Foothills",
      date: "Spring 2026",
      description: "Timeless stone courtyards, cedar rainforests, and cascading mountain waterfalls.",
      coverImage: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1000&q=80",
      updatedAt: "2026-12-22T10:00:00Z"
    }
  ],

  gallery: [
    {
      id: "img-1",
      albumId: "alb-1",
      sortOrder: 1,
      title: "First Light at Eagle's Crest",
      caption: "Alpenglow illuminating the upper ridge at 6:10 AM.",
      imageUrl: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-20T10:00:00Z"
    },
    {
      id: "img-2",
      albumId: "alb-1",
      sortOrder: 2,
      title: "Mirror Tarn Reflection",
      caption: "Still alpine waters just before the afternoon breeze arrives.",
      imageUrl: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-20T10:05:00Z"
    },
    {
      id: "img-3",
      albumId: "alb-1",
      sortOrder: 3,
      title: "Valley Mist at Dawn",
      caption: "Low clouds drifting between cedar ridges along Day 3 of the traverse.",
      imageUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-20T10:10:00Z"
    },
    {
      id: "img-4",
      albumId: "alb-2",
      sortOrder: 1,
      title: "Turquoise Cove",
      caption: "Morning calm before launching the sea kayaks.",
      imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-21T10:00:00Z"
    },
    {
      id: "img-5",
      albumId: "alb-2",
      sortOrder: 2,
      title: "Golden Hour Shoreline",
      caption: "Warm evening light over the western headland.",
      imageUrl: "https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-21T10:05:00Z"
    },
    {
      id: "img-6",
      albumId: "alb-2",
      sortOrder: 3,
      title: "Harbor Lookout",
      caption: "Panoramic sweep from the Old Lighthouse Trail.",
      imageUrl: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-21T10:10:00Z"
    },
    {
      id: "img-7",
      albumId: "alb-3",
      sortOrder: 1,
      title: "Sunbeams in Cedar Grove",
      caption: "Filtered morning light along the Cascade Sanctuary path.",
      imageUrl: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-22T10:00:00Z"
    },
    {
      id: "img-8",
      albumId: "alb-3",
      sortOrder: 2,
      title: "Twin Veil Cascades",
      caption: "Hidden waterfall reached after a 45-minute forest walk.",
      imageUrl: "https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-22T10:05:00Z"
    },
    {
      id: "img-9",
      albumId: "alb-3",
      sortOrder: 3,
      title: "Old Caravan Overlook",
      caption: "Historic stone trail winding through terraced valleys.",
      imageUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80",
      updatedAt: "2026-12-22T10:10:00Z"
    }
  ]
};
