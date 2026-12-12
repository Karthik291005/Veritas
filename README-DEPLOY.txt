VERITAS ASSET SOLUTIONS LLP – MULTI-PAGE REDESIGN (STAGING COPY)

Pages: index (hero ethos carousel, clients carousel, Explore Veritas, Why Veritas), about, services (includes Advisory &
Special Situations, Industries We Serve, Client Testimonials), business-model, leadership, contact, privacy, terms, thanks, 404.
Removed pages: why-veritas, industries, credentials (old URLs redirect in .htaccess).
Form: contact.html -> contact.php (PHP mail()) -> thanks.html. Edit recipients at the top of contact.php.

BEFORE GOING LIVE
1. Back up the current public_html (you already have the zip). Upload this folder to a staging sub-domain first.
2. Make sure the mailbox info@veritasol.com exists in cPanel (contact.php sends from and to it).
3. Confirm/clear CC_EMAIL and BCC_EMAIL in contact.php (carried over from the old handler).
4. Do NOT upload the old files that are not part of this site: scontact.html, thanx.php (both belong to
   "Mind Space Technologies"), test-email.php, assets.zip, error_log, and the old assets/ folder.
   Keep certsage.php, .well-known/ and cgi-bin/ if your SSL renewal uses them.
5. .htaccess redirects the old who-we-serve.html and approach.html pages and blocks error_log/test-email.php.
