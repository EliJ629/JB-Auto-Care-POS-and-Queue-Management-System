JB Auto Care: Car Wash POS and Queue Management System

A web-based point-of-sale and queue system built for JB Auto Care Services, a car wash and auto care shop. It replaces the paper logbook at the counter and runs on a tablet, laptop or phone.

The manager on duty signs in to open a shift, then records each vehicle with its plate number, model, owner, contact number, services and assigned washer. Returning customers are filled in automatically from their plate number. Every job moves through Queue, On-going and Done with one-tap buttons, and payment is taken in cash or through a GCash-payable QR code that confirms itself when the customer pays.

Features
- Job board with Queue, On-going and Done panels and wait-time estimates
- Pricing built from the shop's actual price list, by vehicle type and size tier, with custom services and price overrides
- Cash and GCash (QR Ph through PayMongo) payments, with automatic confirmation by webhook
- Sales dashboard with Cash and GCash totals, cars per hour and top services
- Washer history showing each washer's vehicles and packages handled
- Shift handover and end-of-day closing report with expected cash in the drawer
- Customer records with visit history
- Admin controls for prices, packages, staff, accounts, voids and refunds, with an audit log

Roles
- Manager: runs the counter, takes jobs and payments, sets washers on duty
- Admin: everything the manager can do, plus prices, staff, accounts and refunds

Tech stack
Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, Realtime, Row Level Security), PayMongo API, Recharts, deployed on Vercel.