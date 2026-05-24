from rest_framework import viewsets
from .models import Medicament
from .serializers import MedicamentSerializer
from django.views.decorators.csrf import csrf_exempt

class MedicamentViewSet(viewsets.ModelViewSet):
    queryset = Medicament.objects.all()
    serializer_class = MedicamentSerializer