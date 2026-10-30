import React from "react";

export function SeoJsonLd() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": "https://tonmoysarker.com/#person",
        name: "Tonmoy Sarker",
        givenName: "Tonmoy",
        familyName: "Sarker",
        jobTitle: "Full Stack Web Developer",
        description:
          "Tonmoy Sarker is a Full Stack and MERN Stack Web Developer specializing in Next.js, React, TypeScript, Node.js, Express.js, MongoDB, and Tailwind CSS.",
        url: "https://tonmoysarker.com/",
        image: "https://tool.tonmoy.app/tonmoy-sarker.jpg",
        mainEntityOfPage: "https://tonmoysarker.com/",
        sameAs: [
          "https://tonmoysarker.com/",
          "https://github.com/TonmoySarker-BD",
          "https://tool.tonmoy.app/",
        ],
        knowsAbout: [
          "Full Stack Web Development",
          "MERN Stack",
          "Next.js",
          "React",
          "TypeScript",
          "JavaScript",
          "Node.js",
          "Express.js",
          "MongoDB",
          "Tailwind CSS",
          "Web Application Architecture",
        ],
      },
      {
        "@type": "WebSite",
        "@id": "https://tool.tonmoy.app/#website",
        url: "https://tool.tonmoy.app/",
        name: "Toolix — Universal Video & Audio Downloader",
        alternateName: [
          "Toolix",
          "Toolix Downloader",
          "Tonmoy App Media Downloader",
        ],
        description:
          "Download 4K, 2K, 1080p Full HD MP4 videos and 320kbps MP3 audio from YouTube, Facebook, Instagram, TikTok, X (Twitter), SoundCloud, Vimeo, and 1,000+ platforms. Engineered by Tonmoy Sarker.",
        publisher: {
          "@id": "https://tonmoysarker.com/#person",
        },
        creator: {
          "@id": "https://tonmoysarker.com/#person",
        },
        inLanguage: "en-US",
      },
      {
        "@type": ["WebApplication", "SoftwareApplication"],
        "@id": "https://tool.tonmoy.app/#application",
        name: "Toolix",
        url: "https://tool.tonmoy.app/",
        applicationCategory: "MultimediaApplication",
        applicationSubCategory: "Video and Audio Downloader",
        operatingSystem: "All, Web Browser, Windows, macOS, Linux, iOS, Android",
        browserRequirements: "Requires JavaScript. Modern HTML5 browser.",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0.00",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
        author: {
          "@id": "https://tonmoysarker.com/#person",
        },
        creator: {
          "@id": "https://tonmoysarker.com/#person",
        },
        maintainer: {
          "@id": "https://tonmoysarker.com/#person",
        },
        featureList: [
          "YouTube 4K UHD, 1440p, 1080p 60fps MP4 Video Downloader",
          "YouTube Shorts & MP3 320kbps Audio Converter",
          "Facebook Reels, Watch & Public HD Video Downloader",
          "Instagram Reels, Posts & IGTV Video Downloader",
          "TikTok Video Downloader Without Watermark & MP3 Audio",
          "X (Twitter) Video & GIF to MP4 Downloader",
          "SoundCloud 320kbps MP3, M4A & WAV Track Downloader",
          "Reddit Video + Audio Auto-Muxing Downloader",
          "Vimeo, Twitch Clips, Pinterest, Dailymotion & LinkedIn Video Downloader",
          "Automatic FFmpeg Video + Audio Stream Merging",
        ],
        softwareHelp: {
          "@type": "CreativeWork",
          url: "https://tool.tonmoy.app/llms-full.txt",
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": "https://tool.tonmoy.app/#breadcrumb",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Tonmoy Sarker Portfolio",
            item: "https://tonmoysarker.com/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Toolix Universal Video & Audio Downloader",
            item: "https://tool.tonmoy.app/",
          },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
