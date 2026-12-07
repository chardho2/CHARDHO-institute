<!doctype html>
<html <?php language_attributes(); ?> class="h-full">
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#f8fafc" media="(prefers-color-scheme: light)">
    <meta name="theme-color" content="#060a13" media="(prefers-color-scheme: dark)">
    <link rel="manifest" href="<?php echo esc_url(home_url('/manifest.webmanifest')); ?>">
    <link rel="icon" type="image/png" sizes="32x32" href="<?php echo esc_url(home_url('/favicon-32.png')); ?>">
    <link rel="icon" type="image/png" sizes="16x16" href="<?php echo esc_url(home_url('/favicon-16.png')); ?>">
    <link rel="apple-touch-icon" sizes="180x180" href="<?php echo esc_url(home_url('/apple-touch-icon.png')); ?>">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Chardho">
    <meta property="og:type" content="website">
    <meta property="og:title" content="Chardho Aspire Institute | Hindupur">
    <meta property="og:description" content="Industry-aligned tech programs, transparent fees and verifiable certificates from Chardho Aspire Institute, Hindupur.">
    <meta property="og:image" content="<?php echo esc_url(home_url('/logo.png')); ?>">
    <script>
        // Apply the saved theme before first paint to avoid a flash.
        try {
            var stored = localStorage.getItem('chardho.theme');
            var dark = stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
            document.documentElement.classList.toggle('dark', dark);
            document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
        } catch (error) {
            /* default to light */
        }
    </script>
    <?php wp_head(); ?>
</head>
<body <?php body_class('h-full'); ?>>
<?php wp_body_open(); ?>
<div id="root" class="min-h-full"></div>
<?php wp_footer(); ?>
</body>
</html>
