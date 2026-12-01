<?php
defined('ABSPATH') || exit;

/**
 * Course guidance engine — a direct port of the published JavaScript rules so
 * the advice on WordPress is identical to the original campus site.
 */
class Chardho_Guidance {
    public static function profile_options(): array {
        return [
            'interest' => [
                'software' => 'Building apps and websites',
                'data-ai' => 'Data, analytics and AI',
                'security' => 'Cyber security and ethical hacking',
                'cloud' => 'Cloud and DevOps',
                'design' => 'Design, UI/UX and animation',
                'marketing' => 'Digital marketing and content',
            ],
            'background' => [
                'school' => 'School / pre-degree student',
                'graduate' => 'Recent graduate',
                'working' => 'Working professional',
                'non-tech' => 'Switching from a non-tech job',
            ],
            'maths' => [
                'strong' => 'Confident with maths and logic',
                'average' => 'Comfortable, with some practice',
                'weak' => 'Prefer creative, non-maths work',
            ],
            'goal' => [
                'first-job' => 'Land my first tech job',
                'switch' => 'Switch careers quickly',
                'salary' => 'Maximise salary growth',
                'freelance' => 'Freelance and build a portfolio',
                'upskill' => 'Upskill alongside studies/job',
            ],
            'budget' => [
                'value' => 'Keep it under ₹10,000 (without placements)',
                'standard' => 'Around ₹30,000 for the placement track',
                'premium' => 'Premium budget for a specialist program',
                'flexible' => 'Flexible if the outcome is strong',
            ],
        ];
    }

    private static function market_trends(): array {
        return [
            ['skill' => 'Data & AI', 'demand' => 'Very high', 'note' => 'Analysts who can clean data, build dashboards and apply AI tools are the fastest-growing hire in AP and Bengaluru.'],
            ['skill' => 'Full-stack engineering', 'demand' => 'Very high', 'note' => 'React + Node continues to have the largest volume of entry-level openings and freelance work.'],
            ['skill' => 'Cyber security', 'demand' => 'High', 'note' => 'SOC analyst and VAPT roles are expanding as banks, hospitals and SaaS firms harden their systems.'],
            ['skill' => 'Cloud & DevOps', 'demand' => 'High', 'note' => 'AWS/Azure administration and CI/CD skills command a premium even at 1–2 years of experience.'],
        ];
    }

    private static function course_meta(): array {
        return [
            'fs-web' => ['tags' => ['software', 'web'], 'demand' => 96, 'roles' => ['Full-Stack Developer', 'Frontend Engineer', 'Backend Engineer'], 'salaryBand' => '₹4.5–8 LPA', 'trend' => 'Full-stack is still the highest-volume entry-level tech role across Bengaluru and Hyderabad.'],
            'data-analytics' => ['tags' => ['data-ai', 'analytics'], 'demand' => 97, 'roles' => ['Data Analyst', 'BI Analyst', 'MIS / Reporting Analyst'], 'salaryBand' => '₹4.0–7 LPA', 'trend' => 'Data + AI tooling is the fastest-growing skill cluster in 2026 hiring; dashboards and SQL remain interview staples.'],
            'cyber-security' => ['tags' => ['security'], 'demand' => 94, 'roles' => ['SOC Analyst', 'VAPT Analyst', 'Security Associate'], 'salaryBand' => '₹4.5–9 LPA', 'trend' => 'Security spending keeps rising across banks, hospitals and SaaS companies; hands-on lab evidence matters more than certificates.'],
            'cloud-computing' => ['tags' => ['cloud', 'software'], 'demand' => 93, 'roles' => ['Cloud Support Engineer', 'DevOps Engineer', 'Platform Associate'], 'salaryBand' => '₹5–10 LPA', 'trend' => 'AWS/Azure and CI/CD skills carry a salary premium even at one to two years of experience.'],
            'modern-web-design' => ['tags' => ['design', 'web'], 'demand' => 87, 'roles' => ['UI/UX Designer', 'Web Designer', 'Product Design Associate'], 'salaryBand' => '₹3.5–7 LPA', 'trend' => 'Design systems and Figma fluency are in demand across product teams; a strong portfolio beats marks.'],
            'digital-marketing' => ['tags' => ['marketing'], 'demand' => 88, 'roles' => ['Performance Marketer', 'Content Strategist', 'Social Media Executive'], 'salaryBand' => '₹3.0–6 LPA', 'trend' => 'Performance marketing and short-form content skills are hiring strongly across D2C and local businesses.'],
            'animation-vfx' => ['tags' => ['design', 'animation'], 'demand' => 77, 'roles' => ['Motion Designer', 'VFX Artist', '3D Generalist'], 'salaryBand' => '₹3.0–6.5 LPA', 'trend' => 'Animation work is portfolio-led and increasingly remote; the specialist fee reflects studio-grade software and rigs.'],
            'sap-programming' => ['tags' => ['enterprise', 'software'], 'demand' => 85, 'roles' => ['SAP ABAP Consultant', 'ERP Support Analyst'], 'salaryBand' => '₹4.0–9 LPA', 'trend' => 'Enterprise ERP roles are stable and pay well, especially for graduates open to Hyderabad or Pune relocation.'],
            'android-app' => ['tags' => ['mobile', 'software'], 'demand' => 82, 'roles' => ['Android Developer', 'Mobile App Developer'], 'salaryBand' => '₹4.0–8 LPA', 'trend' => 'Kotlin and Jetpack Compose roles continue to grow in product companies and app studios.'],
            'software-testing' => ['tags' => ['testing', 'software'], 'demand' => 80, 'roles' => ['QA Engineer', 'Automation Tester'], 'salaryBand' => '₹3.5–6.5 LPA', 'trend' => 'Automation-first QA is the easiest bridge into tech for non-CS graduates; Selenium/Playwright skills are interview favourites.'],
            'programming-software' => ['tags' => ['core-cs', 'software'], 'demand' => 74, 'roles' => ['Software Trainee', 'Junior Developer'], 'salaryBand' => '₹3.0–5 LPA', 'trend' => 'A fundamentals-first route for school leavers and non-CS graduates before specialising.'],
            'core-java' => ['tags' => ['core-cs', 'software'], 'demand' => 73, 'roles' => ['Java Developer', 'Backend Trainee'], 'salaryBand' => '₹3.5–6 LPA', 'trend' => 'Java remains the backbone of banking and services hiring in India.'],
            'data-structures-algorithms' => ['tags' => ['core-cs'], 'demand' => 84, 'roles' => ['Product Company SDE (after a degree)', 'Interview-ready Developer'], 'salaryBand' => '₹4–10 LPA', 'trend' => 'DSA is the gate to product-company interviews; best combined with a build-focused program.'],
        ];
    }

    private static function affinity_map(): array {
        return [
            'software' => ['software' => 1, 'web' => 0.55, 'mobile' => 0.4, 'testing' => 0.3, 'core-cs' => 0.3, 'cloud' => 0.35, 'enterprise' => 0.2],
            'data-ai' => ['data-ai' => 1, 'analytics' => 0.9, 'core-cs' => 0.35, 'software' => 0.25, 'cloud' => 0.3],
            'security' => ['security' => 1, 'cloud' => 0.4, 'core-cs' => 0.3, 'software' => 0.2],
            'cloud' => ['cloud' => 1, 'security' => 0.4, 'software' => 0.3, 'core-cs' => 0.3],
            'design' => ['design' => 1, 'animation' => 0.85, 'web' => 0.55, 'marketing' => 0.25],
            'marketing' => ['marketing' => 1, 'design' => 0.4, 'web' => 0.2],
        ];
    }

    private static function tags_for_category(string $category): array {
        $value = strtolower($category);
        if (strpos($value, 'data') !== false) return ['data-ai', 'analytics'];
        if (strpos($value, 'security') !== false) return ['security'];
        if (strpos($value, 'design') !== false || strpos($value, 'animation') !== false) return ['design'];
        if (strpos($value, 'marketing') !== false) return ['marketing'];
        if (strpos($value, 'core') !== false) return ['core-cs'];
        return ['software'];
    }

    private static function meta_for(array $course): array {
        $all = self::course_meta();
        if (isset($all[$course['id']])) {
            return $all[$course['id']];
        }
        return [
            'tags' => self::tags_for_category((string) ($course['category'] ?? '')),
            'demand' => 72,
            'roles' => ['Junior Software Engineer', 'Application Support Engineer'],
            'salaryBand' => '₹3.0–5.5 LPA',
            'trend' => 'Steady demand for graduates who can ship working software and communicate clearly.',
        ];
    }

    private static function affinity_for(array $course, string $interest): float {
        $meta = self::meta_for($course);
        $weights = self::affinity_map()[$interest] ?? [];
        $best = 0.0;
        foreach ($meta['tags'] as $tag) {
            $best = max($best, (float) ($weights[$tag] ?? 0));
        }
        return $best;
    }

    private static function adjustment_for(array $course, array $answers): array {
        $meta = self::meta_for($course);
        $tags = $meta['tags'];
        $score = 0;
        $reasons = [];
        $any = static fn(array $needles, array $haystack) => (bool) array_intersect($needles, $haystack);

        switch ($answers['goal'] ?? '') {
            case 'first-job':
                $score += 4;
                if ($any(['software', 'data-ai', 'security', 'cloud', 'testing'], $tags)) $score += 2;
                break;
            case 'switch':
                if ($any(['software', 'data-ai', 'security', 'testing', 'marketing'], $tags)) {
                    $score += 5;
                    $reasons[] = 'A six-month runway is designed for career switchers, with evening batches available.';
                }
                break;
            case 'salary':
                if ($any(['data-ai', 'cloud', 'security', 'software'], $tags)) {
                    $score += 6;
                    $reasons[] = 'This is one of the higher-paying skill tracks in the current market.';
                }
                break;
            case 'freelance':
                if ($any(['design', 'marketing', 'web', 'animation'], $tags)) {
                    $score += 8;
                    $reasons[] = 'The portfolio you build here converts directly into freelance and client work.';
                } elseif (in_array('software', $tags, true)) {
                    $score += 2;
                }
                break;
            case 'upskill':
                if ($any(['core-cs', 'data-ai', 'testing'], $tags)) {
                    $score += 5;
                    $reasons[] = 'Fits neatly alongside a degree or job, with weekend doubt-clearing support.';
                } elseif (in_array('software', $tags, true)) {
                    $score += 2;
                }
                break;
        }

        switch ($answers['background'] ?? '') {
            case 'school':
                if (in_array($course['id'], ['programming-software', 'core-java', 'modern-web-design', 'animation-vfx'], true)) $score += 5;
                if (in_array($course['id'], ['data-structures-algorithms', 'sap-programming', 'data-analytics'], true)) $score -= 3;
                break;
            case 'graduate':
                if ($any(['software', 'data-ai', 'security', 'cloud'], $tags)) $score += 2;
                break;
            case 'working':
                if (in_array($course['id'], ['data-analytics', 'software-testing', 'sap-programming', 'digital-marketing', 'cloud-computing'], true)) {
                    $score += 5;
                    $reasons[] = 'Evening batches are built around a working schedule.';
                }
                break;
            case 'non-tech':
                if (in_array($course['id'], ['modern-web-design', 'digital-marketing', 'animation-vfx', 'software-testing'], true)) {
                    $score += 6;
                    $reasons[] = 'Most students joining this program come from a non-technical background.';
                }
                if (in_array($course['id'], ['core-java', 'data-structures-algorithms', 'sap-programming'], true)) $score -= 4;
                break;
        }

        switch ($answers['maths'] ?? '') {
            case 'strong':
                if (in_array($course['id'], ['data-analytics', 'data-structures-algorithms', 'core-java', 'fs-web', 'cyber-security', 'cloud-computing'], true)) {
                    $score += 4;
                }
                break;
            case 'weak':
                if (in_array($course['id'], ['modern-web-design', 'digital-marketing', 'animation-vfx', 'software-testing'], true)) $score += 5;
                if (in_array($course['id'], ['data-analytics', 'data-structures-algorithms', 'core-java', 'cloud-computing'], true)) $score -= 5;
                break;
        }

        switch ($answers['budget'] ?? '') {
            case 'value':
                if ((int) $course['withoutPlacements'] <= 10000) $score += 3;
                if ((int) $course['withoutPlacements'] > 50000) $score -= 12;
                break;
            case 'premium':
                if ((int) $course['withoutPlacements'] > 50000) $score += 8;
                break;
            case 'flexible':
                $score += 1;
                break;
        }

        return ['score' => $score, 'reasons' => $reasons];
    }

    private static function why_reasons(array $course, array $answers, array $meta, array $adjustment): array {
        $reasons = [];
        $options = self::profile_options();
        $interest_label = $options['interest'][$answers['interest'] ?? ''] ?? null;
        if ($interest_label) {
            $reasons[] = 'You picked “' . mb_strtolower($interest_label) . '”, which is the core of ' . $course['title'] . '.';
        }
        foreach ($adjustment['reasons'] as $reason) {
            $reasons[] = $reason;
        }
        $reasons[] = 'Roles after this program: ' . implode(', ', array_slice($meta['roles'], 0, 2)) . '.';
        if (($answers['budget'] ?? '') === 'value' && (int) $course['withoutPlacements'] <= 10000) {
            $reasons[] = 'The without-placements track keeps the fee under ₹10,000.';
        }
        if (($answers['maths'] ?? '') === 'weak' && in_array($course['id'], ['modern-web-design', 'digital-marketing', 'animation-vfx'], true)) {
            $reasons[] = 'No heavy maths — assessed through studio work and a portfolio.';
        }
        if (($answers['maths'] ?? '') === 'strong' && in_array($course['id'], ['data-analytics', 'data-structures-algorithms'], true)) {
            $reasons[] = 'Your comfort with maths and logic suits the analytical modules.';
        }
        return array_slice($reasons, 0, 4);
    }

    public static function recommend(array $courses, array $answers): array {
        $scored = [];
        foreach ($courses as $course) {
            $meta = self::meta_for($course);
            $affinity = self::affinity_for($course, (string) ($answers['interest'] ?? ''));
            $adjustment = self::adjustment_for($course, $answers);
            $raw = $affinity * 55 + $meta['demand'] * 0.3 + $adjustment['score'];
            $scored[] = ['course' => $course, 'meta' => $meta, 'adjustment' => $adjustment, 'raw' => $raw, 'affinity' => $affinity];
        }

        usort($scored, static function ($a, $b) {
            if ($b['raw'] !== $a['raw']) return $b['raw'] <=> $a['raw'];
            if ($b['meta']['demand'] !== $a['meta']['demand']) return $b['meta']['demand'] <=> $a['meta']['demand'];
            return strcasecmp($a['course']['title'], $b['course']['title']);
        });

        $top_raw = $scored[0]['raw'] ?? 1;
        if ($top_raw == 0) $top_raw = 1;
        $top = [];
        foreach (array_slice($scored, 0, 3) as $index => $entry) {
            $top[] = [
                'course' => [
                    'id' => $entry['course']['id'],
                    'title' => $entry['course']['title'],
                    'category' => $entry['course']['category'],
                    'duration' => $entry['course']['duration'],
                    'instructor' => $entry['course']['instructor'],
                    'image' => $entry['course']['image'],
                    'withPlacements' => (int) $entry['course']['withPlacements'],
                    'withoutPlacements' => (int) $entry['course']['withoutPlacements'],
                ],
                'matchPercent' => $index === 0 ? 96 : max(52, (int) round(($entry['raw'] / $top_raw) * 96)),
                'reasons' => self::why_reasons($entry['course'], $answers, $entry['meta'], $entry['adjustment']),
                'roles' => $entry['meta']['roles'],
                'salaryBand' => $entry['meta']['salaryBand'],
                'marketNote' => $entry['meta']['trend'],
            ];
        }

        $by_demand = $scored;
        usort($by_demand, static fn($a, $b) => $b['meta']['demand'] <=> $a['meta']['demand']);
        $leader = $by_demand[0] ?? null;
        $best_overall = $leader ? [
            'id' => $leader['course']['id'],
            'title' => $leader['course']['title'],
            'demand' => $leader['meta']['demand'],
            'salaryBand' => $leader['meta']['salaryBand'],
            'note' => $leader['meta']['trend'],
        ] : null;

        $options = self::profile_options();
        $goal_labels = [
            'first-job' => 'landing a first tech job',
            'switch' => 'switching careers quickly',
            'salary' => 'growing salary fast',
            'freelance' => 'freelancing with client-ready work',
            'upskill' => 'upskilling alongside work or studies',
        ];
        $math_labels = [
            'strong' => 'strong maths and logic',
            'average' => 'comfortable logic',
            'weak' => 'a creative, non-maths preference',
        ];
        $background = mb_strtolower($options['background'][$answers['background'] ?? ''] ?? 'your background');
        $goal = $goal_labels[$answers['goal'] ?? ''] ?? 'growing your career';
        $maths = $math_labels[$answers['maths'] ?? ''] ?? 'your current level';

        $summary = $top
            ? 'For ' . $background . ' focused on ' . $goal . ', with ' . $maths . ', ' . $top[0]['course']['title'] . ' is the strongest fit. '
                . (!empty($top[1]['course']['title']) ? $top[1]['course']['title'] . ' is a close second' : '')
                . (!empty($top[0]['marketNote']) ? ' — ' . $top[0]['marketNote'] : '')
            : 'The catalog is being updated. Please call the campus for current programs.';

        return [
            'answers' => $answers,
            'summary' => $summary,
            'generatedAt' => Chardho_DB::now(),
            'top' => $top,
            'bestOverall' => $best_overall,
            'marketTrends' => self::market_trends(),
            'nextSteps' => [
                'Book a free lab demo at the Hindupur campus (Saturdays, 10:30 AM).',
                'Confirm your batch and fee track with the admissions desk on +91 94926 20142.',
                'If budget is tight, the Without-Placements track gives the same syllabus and certificate for under ₹10,000 on most programs.',
            ],
        ];
    }

    public static function market_leaders(array $courses, int $limit = 3): array {
        $entries = array_map(static fn($course) => ['course' => $course, 'meta' => self::meta_for($course)], $courses);
        usort($entries, static function ($a, $b) {
            if ($b['meta']['demand'] !== $a['meta']['demand']) return $b['meta']['demand'] <=> $a['meta']['demand'];
            return strcasecmp($a['course']['title'], $b['course']['title']);
        });
        return array_map(static fn($entry) => [
            'id' => $entry['course']['id'],
            'title' => $entry['course']['title'],
            'withPlacements' => (int) $entry['course']['withPlacements'],
            'withoutPlacements' => (int) $entry['course']['withoutPlacements'],
            'demand' => $entry['meta']['demand'],
        ], array_slice($entries, 0, $limit));
    }

    private static function money($value): string {
        return '₹' . number_format((float) $value, 0, '.', ',');
    }

    private static function suggestions_for(array $courses, array $ids): array {
        $by_id = [];
        foreach ($courses as $course) {
            $by_id[$course['id']] = $course;
        }
        $out = [];
        foreach ($ids as $id) {
            if (isset($by_id[$id])) {
                $out[] = [
                    'id' => $by_id[$id]['id'],
                    'title' => $by_id[$id]['title'],
                    'withPlacements' => (int) $by_id[$id]['withPlacements'],
                    'withoutPlacements' => (int) $by_id[$id]['withoutPlacements'],
                ];
            }
        }
        return $out;
    }

    public static function answer(array $courses, string $raw_message): array {
        $message = trim($raw_message);
        $text = mb_strtolower($message);
        $quick = ['Which course is best now?', 'Fees and duration', 'Placement support?', 'How do I verify a certificate?', 'Book a campus visit'];
        $base = ['suggestions' => [], 'quickReplies' => $quick];

        $interest_keywords = [
            ['/data|\bai\b|machine learning|analytics/i', 'data-ai'],
            ['/cyber|hack|security/i', 'security'],
            ['/cloud|devops|aws|azure/i', 'cloud'],
            ['/design|animat|vfx|ui\/?ux/i', 'design'],
            ['/marketing|ads|content/i', 'marketing'],
            ['/app|software|web|cod(e|ing)|developer|program|full[\s-]?stack/i', 'software'],
        ];
        $interest = null;
        foreach ($interest_keywords as $entry) {
            if (preg_match($entry[0], $message)) {
                $interest = $entry[1];
                break;
            }
        }

        $course_keywords = [
            ['/full[\s-]?stack|react|node|front[\s-]?end|back[\s-]?end|web dev/i', 'fs-web'],
            ['/\bai\b|machine learning|\bml\b|data analy|analytics|power bi|sql|dashboard/i', 'data-analytics'],
            ['/cyber|hack|security|vapt|soc\b/i', 'cyber-security'],
            ['/cloud|devops|aws|azure/i', 'cloud-computing'],
            ['/ui\/?ux|web design|design course|figma/i', 'modern-web-design'],
            ['/animation|vfx|3d|motion design/i', 'animation-vfx'],
            ['/marketing|meta ads|content creat|social media/i', 'digital-marketing'],
            ['/sap|abap/i', 'sap-programming'],
            ['/android|kotlin|mobile app/i', 'android-app'],
            ['/testing|qa\b|selenium|playwright/i', 'software-testing'],
            ['/core java|java program/i', 'core-java'],
            ['/dsa|data structure|algorithm|placement prep/i', 'data-structures-algorithms'],
            ['/programming|software dev|beginner coding/i', 'programming-software'],
        ];
        $matched_ids = [];
        foreach ($course_keywords as $entry) {
            if (!preg_match($entry[0], $message)) continue;
            foreach ($courses as $course) {
                if ($course['id'] === $entry[1]) {
                    $matched_ids[] = $entry[1];
                    break;
                }
            }
        }

        if ($message === '') {
            return array_merge($base, ['intent' => 'empty', 'reply' => 'Ask me anything about courses, fees, placements, certificates or visiting the Hindupur campus.']);
        }

        if (preg_match('/^(hi|hello|hey|hai|namaste|good (morning|afternoon|evening))\b/i', $text)) {
            return array_merge($base, [
                'intent' => 'greeting',
                'reply' => 'Namaste! I am the Chardho course guide. I can compare programs, explain fees and placements, or run a 60-second fit check. What are you hoping to do after your course?',
                'quickReplies' => ['Which course is best now?', 'I like design', 'I want a job fast', 'Book a campus visit'],
                'suggestions' => self::suggestions_for($courses, array_column(self::market_leaders($courses, 2), 'id')),
            ]);
        }

        $build_recommendation = function () use ($courses, $interest, $base) {
            if ($interest) {
                $profile = [
                    'interest' => $interest,
                    'background' => 'graduate',
                    'maths' => in_array($interest, ['design', 'marketing'], true) ? 'weak' : 'average',
                    'goal' => 'first-job',
                    'budget' => 'standard',
                ];
                $result = self::recommend($courses, $profile);
                $leader = $result['top'][0];
                $options = self::profile_options();
                return array_merge($base, [
                    'intent' => 'recommendation',
                    'reply' => 'For someone drawn to ' . mb_strtolower($options['interest'][$interest]) . ', ' . $leader['course']['title'] . ' is the best fit at the moment (' . $leader['matchPercent'] . '% match, ' . $leader['salaryBand'] . '). ' . $leader['marketNote'] . ' The full program costs ' . self::money($leader['course']['withPlacements']) . ' with placements or ' . self::money($leader['course']['withoutPlacements']) . ' without.',
                    'suggestions' => array_map(static fn($entry) => [
                        'id' => $entry['course']['id'],
                        'title' => $entry['course']['title'],
                        'withPlacements' => $entry['course']['withPlacements'],
                        'withoutPlacements' => $entry['course']['withoutPlacements'],
                    ], $result['top']),
                    'quickReplies' => ['Run the 60-second fit check', 'What are the fees?', 'Placement support?', 'Book a campus visit'],
                ]);
            }
            $leaders = self::market_leaders($courses, 3);
            $names = array_column($leaders, 'title');
            return array_merge($base, [
                'intent' => 'recommendation',
                'reply' => 'Right now the strongest bets in our catalog are ' . ($names[0] ?? '') . ' and ' . ($names[1] ?? '') . ', followed by ' . ($names[2] ?? '') . '. Data/AI skills and full-stack development have the deepest entry-level demand; cyber security and cloud pay a premium but expect lab practice. Tell me what you enjoy — data, code, security, cloud, design or marketing — and I will narrow it down.',
                'suggestions' => self::suggestions_for($courses, array_column($leaders, 'id')),
                'quickReplies' => ['I enjoy data & AI', 'I enjoy coding', 'I enjoy design', 'I enjoy security', 'Run the fit check'],
            ]);
        };

        if (preg_match('/best course|which course|what course|course should|suggest|recommend|confus|choose|career path|fit for me|guid(e|ance)/i', $text)) {
            return $build_recommendation();
        }
        if ($interest && preg_match('/i like|i enjoy|i love|interested in|i want to (learn|study|become)/i', $text)) {
            return $build_recommendation();
        }

        if (preg_match('/fee|cost|price|afford|emi|scholarship|payment/i', $text)) {
            return array_merge($base, [
                'intent' => 'fees',
                'reply' => 'Most six-month programs are ₹29,999 with placements and ₹7,999 without placements. Animation & VFX is the specialist exception at ₹1,29,999 / ₹99,999. Fees include lab access, study material and your verified certificate; payment is at the campus in UPI, card or bank/EMI.',
                'suggestions' => self::suggestions_for($courses, ['fs-web', 'data-analytics', 'software-testing']),
                'quickReplies' => ['Which track should I pick?', 'Book a campus visit', 'Talk to admissions'],
            ]);
        }
        if (preg_match('/placement|job|hiring|salary|package|recruit|interview|resume/i', $text)) {
            return array_merge($base, [
                'intent' => 'placements',
                'reply' => 'The With-Placements track adds recruiter drives, mock interviews, resume clinics and coordination with 14+ hiring partners. Our published placement record is 95.2% with 480+ alumni placed. Without-Placements students get the same training and certificate but handle their own job search.',
                'suggestions' => self::suggestions_for($courses, ['fs-web', 'data-analytics', 'cyber-security']),
                'quickReplies' => ['Fees and duration', 'Which course has best salary?', 'Talk to admissions'],
            ]);
        }
        if (preg_match('/certificate|credential|verify|fake|valid/i', $text)) {
            return array_merge($base, [
                'intent' => 'certificate',
                'reply' => 'Every graduate receives a Chardho credential with a unique ID. Recruiters can confirm it on the Verify page in seconds' . ($courses ? ' — try the sample ID CHARDHO-FS-2026-8841.' : '.') . ' Certificates are issued only for completed, enrolled programs and can be revoked if misused.',
                'quickReplies' => ['Which course is best now?', 'Book a campus visit', 'What are the fees?'],
            ]);
        }
        if (preg_match('/address|location|where|reach|campus|visit|map|hindupur/i', $text)) {
            return array_merge($base, [
                'intent' => 'campus',
                'reply' => 'The campus is at Lakshmi Nagar, Muddireddypalli, Hindupur, AP 515201 — about 300 m from the bus stand. Walk-in lab demos run every Saturday at 10:30 AM, and the admissions desk answers +91 94926 20142 between 9 AM and 7 PM, Monday to Saturday.',
                'quickReplies' => ['Book a campus visit', 'What are the fees?', 'Which course is best now?'],
            ]);
        }
        if (preg_match('/batch|timing|time|morning|evening|duration|months|online|offline/i', $text)) {
            return array_merge($base, [
                'intent' => 'batches',
                'reply' => 'Every program runs for six months with morning and evening batches, capped at 20 workstations per lab. Classes are in person at Hindupur — this is a lab-first campus, not an online course. New batches start most Mondays.',
                'suggestions' => self::suggestions_for($courses, ['fs-web', 'data-analytics']),
                'quickReplies' => ['Book a campus visit', 'Fees and duration', 'Talk to admissions'],
            ]);
        }
        if (preg_match('/human|advisor|counsel|call|contact|talk|phone|email|admission/i', $text)) {
            return array_merge($base, [
                'intent' => 'human',
                'reply' => 'Happy to connect you with the admissions desk. Call or WhatsApp +91 94926 20142, email admissions@chardho.com, or submit the contact form and an advisor will call you back within one working day.',
                'quickReplies' => ['Book a campus visit', 'What are the fees?', 'Which course is best now?'],
            ]);
        }
        if ($interest && preg_match('/i like|i enjoy|interested|what should i (study|learn|do)|guide me|career|study|learn/i', $text)) {
            return $build_recommendation();
        }

        if ($matched_ids) {
            foreach ($courses as $course) {
                if ($course['id'] === $matched_ids[0]) {
                    $meta = self::meta_for($course);
                    $modules = array_slice((array) $course['modules'], 0, 3);
                    return array_merge($base, [
                        'intent' => 'course',
                        'reply' => $course['title'] . ' is a ' . $course['duration'] . ' program led by ' . $course['instructor'] . '. Fees: ' . self::money($course['withPlacements']) . ' with placements or ' . self::money($course['withoutPlacements']) . ' without. Typical roles: ' . implode(', ', array_slice($meta['roles'], 0, 2)) . ' (' . $meta['salaryBand'] . ').' . ($modules ? ' You will cover ' . implode('; ', $modules) . '.' : ''),
                        'suggestions' => self::suggestions_for($courses, array_slice($matched_ids, 0, 2)),
                        'quickReplies' => ['What are the fees?', 'Placement support?', 'Run the fit check'],
                    ]);
                }
            }
        }

        return array_merge($base, [
            'intent' => 'fallback',
            'reply' => 'I can help with courses, fees, placements, certificates or a campus visit — but I did not catch that. Try naming a subject (data, cyber security, cloud, design, marketing, Java) or take the 60-second fit check and I will rank the programs for you.',
            'suggestions' => self::suggestions_for($courses, array_column(self::market_leaders($courses, 2), 'id')),
            'quickReplies' => ['Which course is best now?', 'Fees and duration', 'Talk to admissions', 'Run the fit check'],
        ]);
    }
}
