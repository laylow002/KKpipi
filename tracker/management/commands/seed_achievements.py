from django.core.management.base import BaseCommand

from tracker.models import Achievement, Log


# 20 logros (4 columnas x 5 filas) para Poop y Pee
POOP_PEE_COUNT_MILESTONES = [
    1, 5, 10, 25, 50,
    75, 100, 150, 200, 250,
    300, 400, 500, 750, 1000,
    1500, 2000, 3000, 5000, 10000,
]

# 20 logros (4 columnas x 5 filas) para Wash (máximo 1500)
WASH_COUNT_MILESTONES = [
    1, 5, 10, 20, 30,
    50, 75, 100, 150, 200,
    250, 300, 400, 500, 600,
    750, 900, 1000, 1250, 1500,
]

# 4 franjas de 6 horas (columnas) x 5 hitos (filas) = 20 logros
TIME_SLOTS = [
    (Achievement.TimeSlot.NIGHT, '00:00 – 06:00'),
    (Achievement.TimeSlot.MORNING, '06:00 – 12:00'),
    (Achievement.TimeSlot.AFTERNOON, '12:00 – 18:00'),
    (Achievement.TimeSlot.EVENING, '18:00 – 24:00'),
]

POOP_PEE_SLOT_MILESTONES = [5, 25, 50, 100, 500]
WASH_SLOT_MILESTONES = [1, 5, 10, 25, 50]


class Command(BaseCommand):
    help = 'Crea o actualiza los 120 logros (Poop, Pee, Wash y sus 3 apartados por franja).'

    def handle(self, *args, **options):
        created_count = 0
        updated_count = 0
        valid_codes = set()

        configs = [
            (Log.LogType.POOP, 'Poop', POOP_PEE_COUNT_MILESTONES, POOP_PEE_SLOT_MILESTONES),
            (Log.LogType.PEE, 'Pee', POOP_PEE_COUNT_MILESTONES, POOP_PEE_SLOT_MILESTONES),
            (Log.LogType.WASH, 'Wash', WASH_COUNT_MILESTONES, WASH_SLOT_MILESTONES),
        ]

        for log_type, label_name, count_list, slot_list in configs:
            # 1) Logros totales (20 por tipo)
            for n in count_list:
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

            # 2) Logros por franja horaria de 6h (4 x 5 = 20 por tipo)
            for slot_val, slot_label in TIME_SLOTS:
                for n in slot_list:
                    vez_label = 'vez' if n == 1 else 'veces'
                    code = f'{log_type}_slot{slot_val}_count_{n}'
                    valid_codes.add(code)
                    title = f'{label_name} × {n}'
                    description = f'{n} {vez_label} en la franja {slot_label}.'

                    _, created = Achievement.objects.update_or_create(
                        code=code,
                        defaults={
                            'title': title,
                            'description': description,
                            'log_type': log_type,
                            'rule_type': Achievement.RuleType.SLOT_COUNT,
                            'time_slot': slot_val,
                            'threshold': n,
                        },
                    )
                    if created:
                        created_count += 1
                    else:
                        updated_count += 1

        deleted_count, _ = Achievement.objects.exclude(code__in=valid_codes).delete()

        self.stdout.write(
            self.style.SUCCESS(
                f'Logros listos (120 total). Creados: {created_count}, Actualizados: {updated_count}, Eliminados: {deleted_count}.'
            )
        )