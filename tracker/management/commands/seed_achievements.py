from django.core.management.base import BaseCommand

from tracker.models import Achievement, Log


# 20 logros (4 columnas x 5 filas, de arriba a abajo)
COUNT_MILESTONES = [
    1, 5, 10, 25, 50,
    75, 100, 150, 200, 250,
    300, 400, 500, 750, 1000,
    1500, 2000, 3000, 5000, 10000,
]

# 4 franjas de 6h (columnas) x 5 duraciones (filas) = 20 logros
TIME_SLOTS = [
    (Achievement.TimeSlot.NIGHT, '00:00 – 06:00'),
    (Achievement.TimeSlot.MORNING, '06:00 – 12:00'),
    (Achievement.TimeSlot.AFTERNOON, '12:00 – 18:00'),
    (Achievement.TimeSlot.EVENING, '18:00 – 24:00'),
]

STREAK_MILESTONES = [
    (7, '1 semana', '1s'),
    (30, '1 mes', '1m'),
    (90, '3 meses', '3m'),
    (180, '6 meses', '6m'),
    (365, '1 año', '1a'),
]


class Command(BaseCommand):
    help = 'Crea o actualiza los 80 logros (20 por apartado) de Poop, Pee, Poop in a row y Pee in a row.'

    def handle(self, *args, **options):
        created_count = 0
        updated_count = 0
        valid_codes = set()

        type_labels = {
            Log.LogType.POOP: 'Poop',
            Log.LogType.PEE: 'Pee',
        }

        for log_type, label_name in type_labels.items():
            # 1) Poop / Pee (20 logros de cantidad)
            for n in COUNT_MILESTONES:
                vez_label = 'vez' if n == 1 else 'veces'
                code = f'{log_type}_count_{n}'
                valid_codes.add(code)
                title = f'{label_name} × {n}'
                description = f'Registra {n} {vez_label} {label_name}.'

                _, created = Achievement.objects.update_or_create(
                    code=code,
                    defaults={
                        'title': title,
                        'description': description,
                        'log_type': log_type,
                        'rule_type': Achievement.RuleType.COUNT,
                        'time_slot': None,
                        'threshold': n,
                    },
                )
                if created:
                    created_count += 1
                else:
                    updated_count += 1

            # 2) Poop in a row / Pee in a row (4 franjas de 6h x 5 duraciones)
            for slot_val, slot_label in TIME_SLOTS:
                for days, streak_label, _short in STREAK_MILESTONES:
                    code = f'{log_type}_slot{slot_val}_{days}d'
                    valid_codes.add(code)
                    title = f'{label_name} · {streak_label}'
                    description = f'Franja {slot_label} durante {streak_label}.'

                    _, created = Achievement.objects.update_or_create(
                        code=code,
                        defaults={
                            'title': title,
                            'description': description,
                            'log_type': log_type,
                            'rule_type': Achievement.RuleType.SAME_HOUR_STREAK,
                            'time_slot': slot_val,
                            'threshold': days,
                        },
                    )
                    if created:
                        created_count += 1
                    else:
                        updated_count += 1

        deleted_count, _ = Achievement.objects.exclude(code__in=valid_codes).delete()

        self.stdout.write(
            self.style.SUCCESS(
                f'Logros listos (80 total). Creados: {created_count}, Actualizados: {updated_count}, Eliminados: {deleted_count}.'
            )
        )