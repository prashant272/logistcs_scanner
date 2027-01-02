'use client';

import React from 'react';
import Link from 'next/link';
import {
  Check,
  Target,
  Eye,
  Handshake,
  Globe,
  Zap,
  Star,
  Cpu,
  ArrowRight,
  Users,
  Rocket,
  Quote,
} from 'lucide-react';
import useSEO from '../../hooks/useSEO';

export default function About() {
  useSEO({
    title: 'About Logistics Scanner | Reliable Freight Forwarding Platform',
    description:
      'Learn more about Logistics Scanner, your trusted logistics platform connecting businesses with verified freight forwarders for seamless global cargo shipping.',
    keywords:
      'logistics scanner, freight rate comparison, shipping rates online, logistics platform India, freight forwarding services',
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#eef5ff] via-[#f7faff] to-white text-slate-800 pt-10 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* 1. Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-block px-3.5 py-1 rounded-full bg-blue-100/80 text-[#0066FF] text-xs font-bold uppercase tracking-wider">
              About Us
            </span>
            <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
              Who We <span className="text-[#0066FF]">Are</span>
            </h1>
            <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
              <strong>LogisticsScanner.com</strong> is a global logistics networking and lead-generation platform developed and managed by{' '}
              <strong>BNB Worldwide Pvt. Ltd.</strong> (formerly BNB Travel Community (OPC) Private Limited). Our mission is to bridge logistics businesses with trusted global partners and verified opportunities.
            </p>
            <div>
              <a
                href="#founder-message"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#0052d4] to-[#0066FF] text-white text-sm font-bold shadow-md shadow-blue-600/20 hover:opacity-95 transition-opacity"
              >
                Learn More <ArrowRight size={16} />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden shadow-xl border border-blue-200/40 bg-white">
              <img
                src="/logistics_meeting.png"
                alt="Logistics Scanner Global Team"
                className="w-full h-72 sm:h-80 object-cover"
              />
              <div className="absolute bottom-4 left-4 inline-flex items-center gap-3 bg-white/95 backdrop-blur text-slate-900 px-4 py-2.5 rounded-2xl shadow-lg">
                <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center">
                  <Users size={18} />
                </span>
                <div>
                  <div className="text-lg font-black leading-none text-slate-900">5000+</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mt-0.5">
                    Deliveries
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Mission & Vision */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200/80 flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0066FF] flex items-center justify-center shrink-0">
              <Target size={24} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900">
                Our <span className="text-[#0066FF]">Mission</span>
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                We think that logistics needs to be simple, not stressful. We&apos;re here to make it simple and make shipping faster, smoother, and more transparent. We&apos;re here to revolutionize the way businesses do logistics and help them get the best service at the right price.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200/80 flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0066FF] flex items-center justify-center shrink-0">
              <Eye size={24} />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900">
                Our Vision &amp; <span className="text-[#0066FF]">Leadership</span>
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                LogisticsScanner was founded by <strong>Mr. Ashish Pandey</strong> (Managing Director) with a vision to simplify and digitalize global logistics. The platform is owned and managed by <strong>BNB Worldwide Pvt. Ltd.</strong> (formerly BNB Travel Community (OPC) Private Limited), ensuring strong corporate governance and reliability.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Customer Obsession + Why Choose Us */}
        <section className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-slate-200/80 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl overflow-hidden border border-slate-100 shadow-sm">
              <img
                src="/customer_network.png"
                alt="Customer Obsession - Logistics Scanner"
                className="w-full h-44 object-cover"
              />
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
              Customer Obsession: <br />
              Your Success, <span className="text-[#0066FF]">Our Priority</span>
            </h2>
            <p className="text-slate-600 text-sm leading-relaxed">
              At Logistics Scanner, we prioritize our customers. Every feature we design, every innovation we introduce, and every service we deliver is crafted with your needs in mind. We&apos;re not just connecting you to logistics providers—we&apos;re here to save your time and money.
            </p>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-lg font-black text-[#0066FF] mb-3">Why Choose Us?</h3>
            {[
              {
                title: 'Ease of Digital Experience',
                desc: 'Quickly compare and book logistics services online with a seamless interface.',
              },
              {
                title: 'Live Tracking',
                desc: 'Stay updated on your shipments in real-time with our live tracking system.',
              },
              {
                title: 'Personalized Solutions',
                desc: 'We tailor our services to meet your unique business needs.',
              },
              {
                title: '24/7 Customer Support',
                desc: 'Our dedicated team is always available to assist you, anytime you need help.',
              },
              {
                title: 'Your Success is Our Priority',
                desc: 'We tackle your logistics challenges so you can focus on growing your business.',
              },
            ].map((item, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <span className="mt-0.5 w-5 h-5 rounded-full bg-[#0066FF] text-white flex items-center justify-center shrink-0">
                  <Check size={12} className="stroke-[3]" />
                </span>
                <p className="text-sm text-slate-700 leading-relaxed">
                  <strong className="text-slate-900">{item.title}</strong> – {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Founder's Message */}
        <section id="founder-message" className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-slate-200/80">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#0066FF] text-white text-xs font-bold uppercase tracking-wider">
                Founder&apos;s Message
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
                &ldquo;Connecting Businesses. Simplifying Logistics. Empowering{' '}
                <span className="text-[#0066FF]">Global Trade.</span>&rdquo;
              </h2>

              <div className="space-y-3 text-slate-600 text-sm leading-relaxed">
                <p className="font-bold text-slate-900">Namaskar everyone!</p>
                <p>
                  I am <strong>Ashish Pandey</strong>, Founder of{' '}
                  <strong>LogisticsScanner – The Global B2B Freight Platform</strong>.
                </p>
                <p>
                  In today&apos;s global trade environment, importers, exporters, manufacturers and traders need reliable logistics solutions, transparent pricing and live tracking. At the same time, logistics service providers need better opportunities to connect with genuine customers and grow their businesses.
                </p>
                <p>
                  Our mission is to bring the logistics industry onto one unified digital platform, where businesses can discover logistics service providers, compare freight rates and connect with the right partners. Through LogisticsScanner, users can explore multiple logistics services, including Sea Freight – FCL and LCL, Air Freight, Land Transportation, Warehousing, Customs Clearance and Freight Forwarding.
                </p>
                <p>
                  But LogisticsScanner is not just about comparing freight rates. It is about building a strong global logistics network where vendors, importers, exporters and businesses can connect, collaborate and create new opportunities.
                </p>

                <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-4 flex items-start gap-3">
                  <Quote size={20} className="text-[#0066FF] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#0066FF]">
                      Our Mission:
                    </p>
                    <p className="text-sm font-bold text-slate-900">
                      To simplify global logistics, create business opportunities and connect the world through one platform.
                    </p>
                  </div>
                </div>

                <p>
                  I would like to thank our partners, vendors, customers and our entire team for believing in our vision and being part of this journey. This is just the beginning. Together, we are working towards a smarter, more connected future for the logistics industry.
                </p>
                <p className="font-bold text-[#0066FF]">
                  Join LogisticsScanner. Connect Globally. Grow Together. Thank you!
                </p>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col items-center">
              <div className="w-full max-w-[280px] rounded-3xl overflow-hidden bg-slate-100 border border-slate-200 shadow-md">
                <img
                  src="/founder-ashish-pandey.jpg"
                  alt="Ashish Pandey - Founder & Director, LogisticsScanner"
                  className="w-full h-72 object-cover object-top"
                />
                <div className="bg-white p-4 border-t border-slate-100">
                  <h3 className="text-lg font-black text-slate-900">Ashish Pandey</h3>
                  <p className="text-xs font-bold text-[#0066FF] uppercase tracking-wider">
                    Founder &amp; Director
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    LogisticsScanner
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Why Logistics Scanner? */}
        <section className="space-y-6">
          <div className="text-center">
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Why Logistics <span className="text-[#0066FF]">Scanner?</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: <Globe size={22} />,
                title: 'All-in-One Platform',
                desc: 'No more calling around — Logistics Scanner brings all logistics providers together in one place.',
              },
              {
                icon: <Zap size={22} />,
                title: 'Fast & Cost-Effective Shipping',
                desc: 'Instantly compare prices from multiple carriers and choose the shipping method that fits your budget and timeline.',
              },
              {
                icon: <Star size={22} />,
                title: 'Real Reviews, Smarter Choices',
                desc: 'Access genuine customer reviews and ratings to make informed decisions with confidence.',
              },
              {
                icon: <Cpu size={22} />,
                title: 'AI-Powered Matchmaking',
                desc: 'Our smart algorithms connect your business with the most suitable logistics partners, ensuring efficient and reliable shipping every time.',
              },
            ].map((card, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 text-center space-y-3 hover:border-blue-200 transition-colors"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0066FF] flex items-center justify-center mx-auto">
                  {card.icon}
                </div>
                <h3 className="text-sm font-black text-slate-900">{card.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Bottom CTA Banner */}
        <section className="bg-gradient-to-r from-[#0052d4] via-[#0066FF] to-[#1a75ff] rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-white/15 items-center justify-center shrink-0">
              <Rocket size={24} />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black">
                Ready to Grow Your Global Logistics Business?
              </h2>
              <p className="text-blue-100 text-xs sm:text-sm">
                Join Logistics Scanner today and connect with thousands of logistics professionals worldwide.
              </p>
            </div>
          </div>
          <Link
            href="/vendor-auth"
            className="shrink-0 inline-flex items-center gap-2 px-6 py-3 bg-white text-[#0066FF] font-bold text-sm rounded-xl hover:bg-blue-50 transition-colors shadow"
          >
            Join Vendor Network <ArrowRight size={16} />
          </Link>
        </section>
      </div>
    </div>
  );
}
