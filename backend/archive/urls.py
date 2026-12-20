from django.urls import path
from .views import MyPDAEntriesView, PDAEntryListView, submit_to_archive

urlpatterns = [
    path('entries/', PDAEntryListView.as_view(), name='archive-entries'),
    path('mine/', MyPDAEntriesView.as_view(), name='archive-mine'),
    path('submit/', submit_to_archive, name='submit-to-archive'),
]
